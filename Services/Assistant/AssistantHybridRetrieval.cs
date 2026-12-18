using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
namespace KicksMvc.Services.Assistant;
public sealed record AssistantHit(string Id,double Score,string Source);
public sealed class AssistantHybridRetrieval(AssistantKnowledgeService kb,IHttpClientFactory clients,IConfiguration config,IWebHostEnvironment env,ILogger<AssistantHybridRetrieval> log)
{
 readonly SemaphoreSlim gate=new(1,1);float[][]? vectors;string? version;
 readonly ConcurrentDictionary<string,(DateTimeOffset At,float[] Vector)> queries=new();
 public string Status {get;private set;}="cold";
 public string Model=>config["Assistant:EmbeddingModel"]??"embeddinggemma:300m";
 static bool Valid(float[][]? rows,int count)=>rows is {Length:>0}&&rows.Length==count&&rows[0] is {Length:>=32 and <=4096}&&rows.All(v=>v!=null&&v.Length==rows[0].Length&&v.All(float.IsFinite));
 async Task<float[][]> Embed(string[] texts,CancellationToken ct)
 {
  using var timeout=CancellationTokenSource.CreateLinkedTokenSource(ct);timeout.CancelAfter(TimeSpan.FromSeconds(texts.Length==1?3:15));
  using var r=await clients.CreateClient("AssistantLocal").PostAsJsonAsync("api/embed",new{model=Model,input=texts,keep_alive="5m",options=new{num_gpu=0},truncate=false},timeout.Token);r.EnsureSuccessStatusCode();
  var json=await r.Content.ReadFromJsonAsync<JsonElement>(timeout.Token);
  if(json.ValueKind!=JsonValueKind.Object||!json.TryGetProperty("embeddings",out var data))throw new JsonException("Missing embeddings.");
  var rows=data.Deserialize<float[][]>();
  if(!Valid(rows,texts.Length))throw new JsonException("Invalid embedding response.");return rows!;
 }
 async Task Ensure(CancellationToken ct)
 {
  if(vectors!=null)return;await gate.WaitAsync(ct);try{
   if(vectors!=null)return;
   var texts=kb.Entries.Select(e=>"title: "+e.Id+" | text: "+e.Tags+" "+e.En+" "+e.Ar).ToArray();
   version=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(Model+string.Join("\n",texts))));
   var dir=Path.Combine(env.ContentRootPath,"App_Data","assistant-embeddings");Directory.CreateDirectory(dir);var path=Path.Combine(dir,version+".json");
   if(File.Exists(path)){var cached=JsonSerializer.Deserialize<float[][]>(await File.ReadAllTextAsync(path,ct));if(Valid(cached,texts.Length))vectors=cached;}
   if(vectors==null){vectors=await Embed(texts,ct);var temp=path+".tmp";await File.WriteAllTextAsync(temp,JsonSerializer.Serialize(vectors),ct);File.Move(temp,path,true);}
   Status="hybrid:"+Model;
  }finally{gate.Release();}
 }
 static double Cos(float[] a,float[] b){if(a.Length!=b.Length)return 0;double dot=0,aa=0,bb=0;for(var i=0;i<a.Length;i++){dot+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}return aa*bb==0?0:dot/Math.Sqrt(aa*bb);}
 public async Task<IReadOnlyList<AssistantHit>> Search(string query,CancellationToken ct,int count=6)
 {
  var lex=kb.Retrieve(query,kb.Entries.Count);var scores=lex.Select((h,i)=>(h.Entry.Id,Score:1d/(40+i))).ToDictionary(x=>x.Id,x=>x.Score);
  try{
   await Ensure(ct);var key=AssistantPlanner.Redact(query);
   if(!queries.TryGetValue(key,out var cached)||cached.At<DateTimeOffset.UtcNow.AddMinutes(-20)){if(queries.Count>128)queries.Clear();cached=(DateTimeOffset.UtcNow,(await Embed(["task: search result | query: "+key],ct))[0]);queries[key]=cached;}
   var semantic=kb.Entries.Select((e,i)=>(e.Id,Score:Cos(cached.Vector,vectors![i]))).Where(x=>x.Score>0.20).OrderByDescending(x=>x.Score).ToArray();
   for(var i=0;i<semantic.Length;i++)scores[semantic[i].Id]=scores.GetValueOrDefault(semantic[i].Id)+1.3/(40+i);
   return scores.OrderByDescending(x=>x.Value).Take(count).Select(x=>new AssistantHit(x.Key,x.Value,"hybrid")).ToArray();
  }catch(Exception e)when(e is HttpRequestException or OperationCanceledException or JsonException or IOException or InvalidOperationException){ct.ThrowIfCancellationRequested();Status="lexical-fallback";log.LogWarning("Assistant embedding fallback {Type}",e.GetType().Name);return lex.Take(count).Select(x=>new AssistantHit(x.Entry.Id,x.Score,"lexical-fallback")).ToArray();}
 }
}

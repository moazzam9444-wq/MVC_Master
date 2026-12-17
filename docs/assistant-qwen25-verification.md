# KICKS assistant model switch

Verified on 17 December 2026 against commit c7122bd plus this change.

## Configuration

The configured model and every assistant fallback now use qwen2.5:7b. This is the same local model digest as qwen2.5:latest used in the initial comparison. Embeddings continue to use embeddinggemma:300m.

## Full conversation comparison

The new --assistant-full-comparison suite invokes the real AssistantConversationService, including conversation tokens, retrieval, inference, decision policy, grounded answers and SQL reads. Both models receive the same 19 user turns and conversational branches. The test creates an approved-owner field and a private booking inside a transaction and rolls back all fixtures.

Every run requires KICKS_TEST_CONNECTION to target the isolated Kicks_BookingTest_20261213_ff31beec database. Production and demo databases are excluded.

Scenarios cover catalogue results verified against the fixture, price and city follow-ups, empty results, Arabic instructions, feature comparisons, solo participation advice and its results follow-up, team membership, compound comparison plus SQL search, guest access, own-account access, another account, credential/SQL injection refusal, topic reset, greetings, tournaments, captain permissions and overview coverage.

Before the advice repair, both models passed 18 of 19 cases. Both treated a solo player asking how to benefit from KICKS as a direct search. The existing advice rule now also recognises the phrasing about not having a team or knowing players, while explicit listing requests remain searches. Three targeted policy checks cover this distinction.

| Final conversation run | Qwen2.5 7B | Qwen3 8B |
|---|---|---|
| Passed turns | 19 / 19 | 19 / 19 |
| Mean complete service latency | 1.080 s | 1.464 s |
| Median complete service latency | 0.307 s | 0.256 s |
| Model-routed turns | 9 | 9 |
| Mean latency of model-routed turns | 2.152 s | 2.994 s |

These are one complete run per model on the local device. Service latency includes retrieval, SQL, fixed routing and model work when needed. The test did not separately subtract first-turn loading or cache effects. It does not measure browser rendering, network delay, concurrent users, every application feature or statistical significance. Accuracy tied on these scenarios. Qwen2.5 had a lower mean and Qwen3 had a slightly lower median over all turns, many of which bypass inference.

## Additional checks

- 35 architecture and grounding checks, including three new advice/search cases.
- 18 normalization and final-routing checks.
- 58 assistant safety and SQL assertions.
- 49 website-assistant checks with rolled-back SQL fixtures.

The final comparison adds 38 passed conversation turns for a total of 198 successful checks and turns across these runs. This is not a code coverage percentage. The narrower safety, website and existing routing checks preceded the last advice-phrase adjustment. The targeted 35-check policy suite and the full 38-turn comparison ran on the final adjustment.

Detailed local records are under .local/model-comparison/full. They include before- and final-model responses, executed actions, result IDs, filters, sources and timing. The local playground was rebuilt and restarted at http://localhost:5630 with the new default. No automated workflow checks ran against Kicks.

## Reproduction

Set KICKS_TEST_CONNECTION to the named isolated test database and Assistant__Model to qwen2.5:7b or qwen3:8b. Run dotnet run --project tests/Auth.Integration -- --assistant-full-comparison. Results are written under .local/model-comparison/full and a nonzero exit indicates a failed conversation check.

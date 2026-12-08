// Presentation only. The native MVC form owns validation, submission and redirects.
(() => {
  const scene = document.querySelector(".player-tunnel");
  const form = document.getElementById("authForm");
  if (!scene || !form) return;
  const { email, password, confirmPassword } = form.elements;
  const feedback = document.createElement("span");
  feedback.className = "tunnel-feedback";
  feedback.id = "emailFormatHint";
  email.after(feedback);
  email.setAttribute("aria-describedby", email.getAttribute("aria-describedby") + " emailFormatHint");
  const hint = document.getElementById("passwordHint");
  const rules = [
    ["8+ characters", value => value.length >= 8],
    ["One letter", value => /[a-z]/i.test(value)],
    ["One number", value => /[0-9]/.test(value)]
  ];
  const chips = rules.map(([label]) => {
    const chip = document.createElement("span");
    chip.textContent = label;
    return chip;
  });
  hint.replaceChildren(...chips);
  let emailVisited = false;
  let serverError = Boolean(document.querySelector("#authSummary"));
  function refresh() {
    const registering = document.body.classList.contains("register-page");
    const emailOK = email.value !== "" && email.validity.valid;
    const badFormat = emailVisited && email.value !== "" && !emailOK;
    email.dataset.format = emailOK ? "valid" : badFormat ? "invalid" : "";
    feedback.textContent = document.getElementById("emailError").textContent ? "" :
      emailOK ? "Email format looks good." : badFormat ? "Use a format like name@example.com." : "";
    const checks = rules.map(([,matches]) => registering && matches(password.value));
    checks.forEach((met, i) => {
      chips[i].textContent = (met ? "✓ " : "") + rules[i][0];
      chips[i].toggleAttribute("data-met",met);
    });
    const passwordFocus = document.activeElement === password || document.activeElement === confirmPassword;
    scene.dataset.lamps = registering && password.value ? checks.filter(Boolean).length :
      emailOK ? (password.value ? 3 : 2) : email.value ? 1 : 0;
    scene.toggleAttribute("data-lit",emailOK);
    scene.toggleAttribute("data-close",passwordFocus);
    scene.toggleAttribute("data-error",serverError || badFormat || Boolean(form.querySelector('[aria-invalid="true"]')));
    scene.toggleAttribute("data-pending",document.getElementById("submitAuth").disabled && !form.querySelector('[aria-invalid="true"]'));
  }
  form.addEventListener("focusin",refresh);
  form.addEventListener("focusout",event => {
    if (event.target === email) emailVisited = true;
    queueMicrotask(refresh);
  });
  form.addEventListener("input",() => { serverError = false; refresh(); });
  form.addEventListener("change",refresh);
  form.addEventListener("submit",refresh);
  new MutationObserver(() => { emailVisited = false; serverError = false; refresh(); })
    .observe(document.getElementById("nameGroup"),{attributes:true,attributeFilter:["hidden"]});
  window.addEventListener("pageshow",refresh);
  refresh();
})();
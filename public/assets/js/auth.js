const form = document.getElementById("login-form");
const message = document.getElementById("login-message");

if (form) {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const formData = new FormData(form);
    const portal = form.dataset.portal || "main";
    message.textContent = "Authorizing...";

    const payload = {
      username: formData.get("username"),
      password: formData.get("password"),
      portal
    };

    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const result = await response.json();
    if (!response.ok) {
      message.textContent = result.message || "Login failed";
      return;
    }

    localStorage.setItem("scadaToken", result.token);
    localStorage.setItem("scadaRole", result.role);
    localStorage.setItem("scadaUsername", result.username);

    if (result.role === "admin") {
      window.location.href = "/admin";
      return;
    }

    if (result.role === "operator" || result.role === "hacker") {
      window.location.href = "/operator";
    }
  });
}

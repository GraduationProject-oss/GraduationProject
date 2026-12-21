/** The staff password rule the API enforces: 10 characters, one digit, 72 UTF-8 bytes at most. */
export function passwordProblem(password: string) {
  return password.length < 10 || !/[0-9]/.test(password) || new TextEncoder().encode(password).length > 72
    ? "استخدم 10 أحرف على الأقل ورقمًا، وبحد أقصى 72 بايت." : undefined;
}

/** Reads the emailed code from the address fragment. */
export function resetCode(hash: string) {
  const values = new URLSearchParams(hash.replace(/^#/, ""));
  const email = values.get("email");
  const token = values.get("token");
  return email && token && /^[a-f0-9]{48}$/.test(token) ? { email, token } : null;
}

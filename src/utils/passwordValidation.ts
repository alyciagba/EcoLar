export interface PasswordRule {
  id: string;
  label: string;
  valid: boolean;
}

export function evaluatePasswordStrength(password: string): {
  rules: PasswordRule[];
  isValid: boolean;
} {
  const rules: PasswordRule[] = [
    { id: "length", label: "Mínimo de 8 caracteres", valid: password.length >= 8 },
    { id: "upper", label: "Pelo menos 1 letra maiúscula (A–Z)", valid: /[A-Z]/.test(password) },
    { id: "lower", label: "Pelo menos 1 letra minúscula (a–z)", valid: /[a-z]/.test(password) },
    { id: "number", label: "Pelo menos 1 número (0–9)", valid: /[0-9]/.test(password) },
  ];

  return {
    rules,
    isValid: rules.every((rule) => rule.valid),
  };
}

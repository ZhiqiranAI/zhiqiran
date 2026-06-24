export function appendFormulaToken(expression: string, token: string): string {
  if (!expression.trim()) {
    if (token === "\\frac") {
      return "\\frac{x}{y}";
    }

    if (token === "\\sqrt") {
      return "\\sqrt{x}";
    }

    if (token === "^") {
      return "x^2";
    }

    return token;
  }

  if (token === "\\frac") {
    return `${expression}\\frac{x}{y}`;
  }

  if (token === "\\sqrt") {
    return `${expression}\\sqrt{x}`;
  }

  if (token === "^") {
    return `${expression}^2`;
  }

  return `${expression}${token}`;
}

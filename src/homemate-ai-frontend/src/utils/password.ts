// FR-02: rules for a new password (set-password screen after a reset or
// invitation link). Sign-up uses the same minimum length.
export const PASSWORD_MIN_LENGTH = 8;

// Returns an error message, or null when the password can be saved.
export function validateNewPassword(password: string, confirmPassword: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`;
  }
  if (password !== confirmPassword) return "The two passwords do not match.";
  return null;
}

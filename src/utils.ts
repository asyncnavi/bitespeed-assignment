export class ValidationUtils {
  private static readonly EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  private static readonly PHONE_REGEX = /^[\d\s\-\(\)\+]+$/;
  private static readonly MIN_PHONE_LENGTH = 7;
  private static readonly MAX_PHONE_LENGTH = 15;

  public static isValidEmail(email: string): boolean {
    if (!email || typeof email !== "string") {
      return false;
    }
    return this.EMAIL_REGEX.test(email.trim());
  }

  public static isValidPhoneNumber(phoneNumber: string): boolean {
    if (!phoneNumber || typeof phoneNumber !== "string") {
      return false;
    }

    const trimmedPhone = phoneNumber.trim();

    if (!this.PHONE_REGEX.test(trimmedPhone)) {
      return false;
    }

    const digitsOnly = trimmedPhone.replace(/\D/g, "");

    return (
      digitsOnly.length >= this.MIN_PHONE_LENGTH &&
      digitsOnly.length <= this.MAX_PHONE_LENGTH
    );
  }

  public static isEmpty(value: string | undefined | null): boolean {
    return !value || value.trim() === "";
  }
  public static hasRequiredField(
    email?: string,
    phoneNumber?: string,
  ): boolean {
    return !this.isEmpty(email) || !this.isEmpty(phoneNumber);
  }

  public static validateInputs(
    email?: string,
    phoneNumber?: string,
  ): {
    isValid: boolean;
    hasRequiredFields: boolean;
    emailValid: boolean;
    phoneValid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];
    const hasRequiredFields = this.hasRequiredField(email, phoneNumber);

    if (!hasRequiredFields) {
      errors.push("At least one of email or phoneNumber must be provided");
    }

    const emailValid = email ? this.isValidEmail(email) : true;
    const phoneValid = phoneNumber
      ? this.isValidPhoneNumber(phoneNumber)
      : true;

    if (email && !this.isEmpty(email) && !emailValid) {
      errors.push("Invalid email format");
    }

    if (phoneNumber && !this.isEmpty(phoneNumber) && !phoneValid) {
      errors.push("Invalid phone number format");
    }

    return {
      isValid: hasRequiredFields && emailValid && phoneValid,
      hasRequiredFields,
      emailValid,
      phoneValid,
      errors,
    };
  }

  public static sanitizeEmail(email?: string): string | null {
    if (this.isEmpty(email)) {
      return null;
    }
    return email!.trim().toLowerCase();
  }

  public static sanitizePhoneNumber(phoneNumber?: string): string | null {
    if (this.isEmpty(phoneNumber)) {
      return null;
    }
    return phoneNumber!.trim();
  }

  public static normalizePhoneNumber(phoneNumber?: string): string | null {
    if (this.isEmpty(phoneNumber)) {
      return null;
    }
    return phoneNumber!.replace(/\D/g, "");
  }
}

export const isValidEmail = ValidationUtils.isValidEmail.bind(ValidationUtils);
export const isValidPhoneNumber =
  ValidationUtils.isValidPhoneNumber.bind(ValidationUtils);
export const isEmpty = ValidationUtils.isEmpty.bind(ValidationUtils);
export const hasRequiredField =
  ValidationUtils.hasRequiredField.bind(ValidationUtils);

export interface AuthParent {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  address: string | null;
  profile_photo_url: string | null;
  has_subscription_student: boolean;
}

export interface ApiError {
  /** Some 422s send only `errors`, e.g. public pre-registration and change-password. */
  message?: string;
  error?: "account_not_activated" | "account_disabled";
  errors?: Record<string, string[]>;
  /** HTTP status of the response this came from. Optional and additive — see note below. */
  status?: number;
}

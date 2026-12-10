export type ContactField = {
  full_name: string;
  relationship: string;
  phone: string;
  address: string;
  email: string;
  is_primary: boolean;
};

export type FormValues = {
  branch_id: number | null;
  first_name: string;
  last_name: string;
  student_number: string;
  grade_level: string;
  section: string;
  birthday: string;
  enrollment_type: "subscription" | "non_subscription";
  allergies: string;
  notes: string;
  subscription_start_month: string;
  subscription_start_year: number | null;
  subscription_end_month: string;
  subscription_end_year: number | null;
  signatory_name: string;
  permissions_checked: boolean;
  contacts: ContactField[];
};

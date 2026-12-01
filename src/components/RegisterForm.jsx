import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import FormField from "./FormField.jsx";
import PhoneField, { readPhone } from "./PhoneField.jsx";
import { useDashboardDemo } from "../context/DashboardDemoContext.jsx";
import { registerRequest } from "../api/auth.js";
import {
  isValidPhone,
  isValidWebsite,
  isValidPassword,
} from "../utils/validation.js";

const uploadClasses =
  "min-w-0 cursor-pointer text-sm text-(--muted) file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-(--nav-panel) file:px-3 file:py-2 file:font-semibold file:text-(--primary) hover:file:bg-(--line)";
const emptyForm = {
  firstName: "",
  lastName: "",
  organizationName: "",
  contactName: "",
  email: "",
  website: "",
  location: "",
  description: "",
  password: "",
  confirmPassword: "",
};

function validate(
  form,
  emailIsValid,
  isOrganization,
  { number, phone, code, invalidCode },
) {
  const errors = {};
  if (isOrganization) {
    if (!form.organizationName.trim())
      errors.organizationName = "Enter your organization name.";
    if (!form.contactName.trim())
      errors.contactName = "Enter a contact person.";
  } else {
    if (!form.firstName.trim()) errors.firstName = "Enter your first name.";
    if (!form.lastName.trim()) errors.lastName = "Enter your last name.";
  }
  if (!code || invalidCode) errors.phone = "Select a country calling code.";
  else if (!number || number.startsWith("+") || !isValidPhone(phone)) {
    errors.phone = "Enter a phone number with 7 to 15 digits.";
  }
  if (form.website.trim() && !isValidWebsite(form.website.trim())) {
    errors.website = "Enter a website URL starting with https:// or http://.";
  }
  if (!emailIsValid) errors.email = "Enter a valid email address.";
  if (isOrganization && !form.location.trim())
    errors.location = "Enter where you are based.";
  if (isOrganization && form.description.trim().length < 20)
    errors.description =
      "Describe your organization in at least 20 characters.";
  if (!isValidPassword(form.password))
    errors.password =
      "Use at least 8 characters, including a capital letter, a number, and a special character.";
  else if (new TextEncoder().encode(form.password).length > 72)
    errors.password = "Password must be 72 bytes or fewer.";
  if (form.confirmPassword !== form.password)
    errors.confirmPassword = "Passwords do not match.";
  return errors;
}

export default function RegisterForm({ role, children }) {
  const isOrganization = role === "organizations";
  const navigate = useNavigate();
  const { selectAccount } = useDashboardDemo();
  const [form, setForm] = useState(emptyForm);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const handleChange = (event) => {
    const { name, value, validity } = event.target;
    const nextForm = { ...form, [name]: value };
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({
      ...current,
      [name]:
        name === "email" && value && !validity.valid
          ? "Enter a valid email address."
          : undefined,
      ...((name === 'password' || name === 'confirmPassword') && current.confirmPassword
        ? { confirmPassword: nextForm.password === nextForm.confirmPassword ? undefined : 'Passwords do not match.' }
        : {}),
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;
    const emailField = event.currentTarget.elements.namedItem("email");
    const phone = readPhone(event.currentTarget.elements, "phone");
    const nextErrors = validate(
      form,
      emailField.validity.valid,
      isOrganization,
      phone,
    );
    setErrors(nextErrors);
    const firstError = Object.keys(nextErrors)[0];
    if (firstError) {
      event.currentTarget.elements
        .namedItem(
          firstError === "phone" && !phone.code ? "phone-code" : firstError,
        )
        .focus();
      return;
    }
    const fields = event.currentTarget.elements;
    const photo =
      role === "volunteer" ? fields.namedItem("photo")?.files[0] : undefined;
    const cv =
      role === "volunteer" ? fields.namedItem("cv")?.files[0] : undefined;
    if (
      photo &&
      (!["image/jpeg", "image/png", "image/webp"].includes(photo.type) ||
        photo.size > 2 * 1024 * 1024)
    ) {
      setErrors({ form: "Choose a JPG, PNG, or WebP photo up to 2 MB." });
      return;
    }
    if (cv && (cv.type !== "application/pdf" || cv.size > 5 * 1024 * 1024)) {
      setErrors({ form: "Choose a PDF CV up to 5 MB." });
      return;
    }
    setSaving(true);
    try {
      const { token, user } = await registerRequest({
        role,
        name: isOrganization
          ? form.organizationName.trim()
          : `${form.firstName.trim()} ${form.lastName.trim()}`,
        email: form.email.trim(),
        password: form.password,
        phone: phone.phone,
        website: form.website.trim(),
        location: form.location.trim(),
        contactName: form.contactName.trim(),
        description: form.description.trim(),
        photo,
        cv,
      });
      selectAccount({ ...user, token, photo, cv });
      navigate(`/${user.role}/dashboard`, { replace: true });
    } catch (error) {
      setErrors(
        error.status === 409
          ? { email: error.message }
          : { form: error.message },
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      className="grid min-w-0 gap-5"
      aria-label={isOrganization ? "Organization sign up" : "Volunteer sign up"}
      noValidate
      onSubmit={handleSubmit}
    >
      {children}
      {isOrganization ? (
        <>
          <FormField
            label="Organization name *"
            name="organizationName"
            autoComplete="organization"
            required
            value={form.organizationName}
            onChange={handleChange}
            error={errors.organizationName}
          />
          <FormField
            label="Contact person *"
            name="contactName"
            autoComplete="name"
            required
            value={form.contactName}
            onChange={handleChange}
            error={errors.contactName}
          />
        </>
      ) : (
        <>
          <FormField
            label="First name *"
            name="firstName"
            autoComplete="given-name"
            required
            value={form.firstName}
            onChange={handleChange}
            error={errors.firstName}
          />
          <FormField
            label="Last name *"
            name="lastName"
            autoComplete="family-name"
            required
            value={form.lastName}
            onChange={handleChange}
            error={errors.lastName}
          />
        </>
      )}
      <FormField
        label="Email *"
        name="email"
        type="email"
        autoComplete="email"
        pattern=".+@.+\..+"
        required
        className="aria-invalid:border-rose-800/60 dark:aria-invalid:border-rose-300/60"
        placeholder="you@example.com"
        value={form.email}
        onChange={handleChange}
        error={errors.email}
      />
      <PhoneField name="phone" required error={errors.phone} />
      <FormField
        label="Website URL (optional)"
        name="website"
        type="url"
        autoComplete="url"
        maxLength={500}
        placeholder="https://example.com"
        value={form.website}
        onChange={handleChange}
        error={errors.website}
      />
      <FormField
        label={isOrganization ? "City or area *" : "City or area (optional)"}
        name="location"
        autoComplete="address-level2"
        placeholder="e.g. Beirut"
        required={isOrganization}
        value={form.location}
        onChange={handleChange}
        error={errors.location}
      />
      {isOrganization && (
        <FormField
          label="About your organization *"
          name="description"
          as="textarea"
          rows={4}
          required
          minLength={20}
          value={form.description}
          onChange={handleChange}
          error={errors.description}
        />
      )}
      <div className="grid gap-2">
        <FormField
          label="Password *"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          placeholder="Create a password"
          value={form.password}
          onChange={handleChange}
          error={errors.password}
          aria-describedby="password-requirements"
        />
        <ul
          id="password-requirements"
          aria-label="Password requirements"
          aria-live="polite"
          aria-atomic="true"
          className="m-0 grid list-none gap-1 p-0 text-sm"
        >
          {[
            ["At least 8 characters", form.password.length >= 8],
            ["At least one capital letter", /[A-Z]/.test(form.password)],
            ["At least one number", /[0-9]/.test(form.password)],
            [
              "At least one special character (e.g. !, @, #)",
              /[^a-z0-9\s]/i.test(form.password),
            ],
          ].map(([requirement, met]) => (
            <li
              key={requirement}
              className={`flex items-center gap-2 ${met ? "text-green-800 dark:text-green-300" : "text-red-800 dark:text-red-300"}`}
            >
              <span
                aria-hidden="true"
                className="inline-block w-4 text-center font-bold"
              >
                {met ? "✓" : "✕"}
              </span>
              <span className="sr-only">{met ? "Met: " : "Not met: "}</span>
              {requirement}
            </li>
          ))}
        </ul>
      </div>
      <FormField
        label="Confirm password *"
        name="confirmPassword"
        type="password"
        autoComplete="new-password"
        required
        placeholder="Re-enter your password"
        value={form.confirmPassword}
        onChange={handleChange}
        error={errors.confirmPassword}
      />
      {role === "volunteer" && (
        <>
          <div className="grid min-w-0 gap-1">
            <FormField
              label="CV (optional)"
              name="cv"
              type="file"
              accept=".pdf,application/pdf"
              className={uploadClasses}
              aria-describedby="cv-formats"
            />
            <p id="cv-formats" className="m-0 text-xs text-(--muted)">
              PDF up to 5 MB
            </p>
          </div>
          <div className="grid min-w-0 gap-1">
            <FormField
              label="Profile photo (optional)"
              name="photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className={uploadClasses}
              aria-describedby="photo-formats"
            />
            <p id="photo-formats" className="m-0 text-xs text-(--muted)">
              JPG, PNG, or WebP up to 2 MB
            </p>
          </div>
        </>
      )}
      {errors.form && (
        <p
          role="alert"
          className="m-0 text-sm text-rose-800 dark:text-rose-300"
        >
          {errors.form}
        </p>
      )}
      <button
        type="submit"
        disabled={saving}
        className="w-full cursor-pointer rounded-xl border-0 bg-(--primary) px-5 py-3 font-semibold text-white hover:bg-(--primary-strong) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--primary) disabled:opacity-60 dark:text-(--bg) sm:w-auto sm:justify-self-start"
      >
        {saving
          ? "Creating account…"
          : isOrganization
            ? "Create organization account"
            : "Create account"}
      </button>
    </form>
  );
}

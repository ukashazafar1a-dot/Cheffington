// components/JoinToCreateProfileForm.tsx
"use client";

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";

import Button from "@/components/Button";
import WelcomePopup from "./WelcomePopup";
import toast from "react-hot-toast";
import { Eye, EyeOff } from "lucide-react";
import {
  submitApplication,
  uploadApplicationDocuments,
  APPLICATION_DOC_ACCEPTED_TYPES,
  APPLICATION_DOC_MAX_BYTES,
  APPLICATION_DOC_MAX_FILES,
  type ApplicationType,
} from "@/lib/api-client";

function isLinkedInProfileUrl(value: string) {
  const raw = value.trim();
  if (!raw) return false;
  const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withProtocol);
    const host = url.hostname.replace(/^www\./i, "").toLowerCase();
    return host === "linkedin.com" || host.endsWith(".linkedin.com");
  } catch {
    return false;
  }
}

const initialForm = {
  applicationType: "chef" as ApplicationType,
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  password: "",
  confirmPassword: "",
  currentRestaurant: "",
  currentRestaurantUrl: "",
  website: "",
  jobTitle: "",
  bio: "",
  instagramUrl: "",
  facebookUrl: "",
  spotifyUrl: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  zipCode: "",
  country: "",
  professionalEmail: "",
  linkedinUrl: "",
  credentialNotes: "",
  professionalProof: "",
  printFirstName: "",
  printLastName: "",
  declarationAccepted: false,
  termsAccepted: false,
};

const JoinToCreateProfileForm = () => {
  const searchParams = useSearchParams();
  const [showPopup, setShowPopup] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [proofFiles, setProofFiles] = useState<File[]>([]);
  const [proofUploadError, setProofUploadError] = useState("");

  const [formData, setFormData] = useState(initialForm);

  // Clear any leftover draft so refresh always starts with a clean form
  useEffect(() => {
    try {
      localStorage.removeItem("chefForm");
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    const t = searchParams.get("type");
    if (t === "chef" || t === "business_owner") {
      setFormData((prev: typeof initialForm) => ({
        ...prev,
        applicationType: t,
      }));
    }
  }, [searchParams]);

  const isChef = formData.applicationType === "chef";
  const isOwner = formData.applicationType === "business_owner";
  const isPublic = formData.applicationType === "public";

  const setApplicationType = (applicationType: ApplicationType) => {
    setFormData((prev: typeof initialForm) => ({
      ...prev,
      applicationType,
    }));
    // Clear proof uploads when switching away from chef/owner verification flows
    if (applicationType === "public") {
      setProofFiles([]);
      setProofUploadError("");
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type, checked } = e.target;

    setFormData({
      ...formData,
      [name]: type === "checkbox" ? checked : value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      setLoading(true);

      if (formData.password !== formData.confirmPassword) {
        toast.error("Password and Verify Password must match");
        setLoading(false);
        return;
      }

      const { confirmPassword: _confirmPassword, ...formWithoutConfirm } =
        formData;
      const payload: typeof formWithoutConfirm & {
        applicationDocuments?: string[];
      } = {
        ...formWithoutConfirm,
      };
      if (isOwner || isPublic) {
        delete (payload as { jobTitle?: string }).jobTitle;
        delete (payload as { professionalEmail?: string }).professionalEmail;
        delete (payload as { linkedinUrl?: string }).linkedinUrl;
        delete (payload as { credentialNotes?: string }).credentialNotes;
      }
      if (isPublic) {
        delete (payload as { professionalProof?: string }).professionalProof;
        delete (payload as { applicationDocuments?: string[] })
          .applicationDocuments;
        if (!payload.currentRestaurant) {
          payload.currentRestaurant = "";
        }
      }

      const hasLegacyProof =
        typeof formData.professionalProof === "string" &&
        formData.professionalProof.length > 0;
      const hasProofUpload = proofFiles.length > 0 || hasLegacyProof;
      const hasProfessionalEmail = Boolean(
        String(formData.professionalEmail || "").trim()
      );
      const linkedinUrl = String(formData.linkedinUrl || "").trim();
      const hasLinkedIn = Boolean(linkedinUrl);

      if (isChef) {
        if (!hasProfessionalEmail && !hasProofUpload && !hasLinkedIn) {
          toast.error(
            "Provide a professional/business email, a LinkedIn profile, or upload proof of employment"
          );
          setLoading(false);
          return;
        }
        if (hasLinkedIn && !isLinkedInProfileUrl(linkedinUrl)) {
          toast.error("Enter a valid LinkedIn profile URL");
          setLoading(false);
          return;
        }
      }

      if (isOwner) {
        if (!hasProofUpload) {
          toast.error("Please upload at least one document or image");
          setLoading(false);
          return;
        }
      }

      // Public individuals: no proof documents or professional email required
      if ((isChef || isOwner) && hasProofUpload) {
        if (proofFiles.length > 0) {
          const documentUrls = await uploadApplicationDocuments(
            proofFiles,
            formData.firstName,
            formData.lastName,
            formData.applicationType
          );
          payload.applicationDocuments = documentUrls;
          payload.professionalProof = documentUrls[0];
        } else if (hasLegacyProof) {
          payload.applicationDocuments = [formData.professionalProof];
          payload.professionalProof = formData.professionalProof;
        }
      }

      if (isChef && !hasProofUpload) {
        delete (payload as { professionalProof?: string }).professionalProof;
        delete (payload as { applicationDocuments?: string[] })
          .applicationDocuments;
      }

      await submitApplication(payload);

      toast.success("Application submitted successfully");
      setShowPopup(true);

      // Full reset — keep selected application type (incl. ?type= from URL)
      const keptType =
        searchParams.get("type") === "chef" ||
        searchParams.get("type") === "business_owner"
          ? (searchParams.get("type") as ApplicationType)
          : formData.applicationType;
      setFormData({ ...initialForm, applicationType: keptType });
      setProofFiles([]);
      setProofUploadError("");
      setShowPassword(false);
      setShowConfirmPassword(false);
      localStorage.removeItem("chefForm");
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Error submitting form";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  const handleClosePopup = () => setShowPopup(false);

  const handleContactClick = () => {
    console.log("Contact clicked");
  };

  return (
    <>
      <section className="md:pb-44 md:pt-20 py-10">
        <div className="page-width w-full">
          <div className="mb-12">
            <h1 className="title text-center mb-1.5">
              Be a <span className="text-[#FF8400]">Cheffington</span>
            </h1>
            <h2 className="subtitle text-center mb-8 ">Create Your Profile</h2>
          </div>

          <form
            onSubmit={handleSubmit}
            className="form-card page-width-narrow"
          >
            <div className="flex flex-wrap gap-3 justify-center mb-4">
              <button
                type="button"
                onClick={() => setApplicationType("chef")}
                className={`px-6 py-2 rounded-md border-2 border-black font-medium transition-colors ${
                  isChef ? "bg-[#FF8400] text-black" : "bg-white hover:bg-gray-50"
                }`}
              >
                Join as Chef/Pro
              </button>
              <button
                type="button"
                onClick={() => setApplicationType("business_owner")}
                className={`px-6 py-2 rounded-md border-2 border-black font-medium transition-colors ${
                  isOwner ? "bg-[#FF8400] text-black" : "bg-white hover:bg-gray-50"
                }`}
              >
                Join as Business Owner
              </button>
            </div>
            <p className="mb-10 text-center text-sm text-gray-600 max-w-xl mx-auto">
              Already a chef? You can also apply as a business owner with the{" "}
              <span className="font-semibold">same email and password</span> to
              claim and manage restaurants. After both are approved, use the
              public site to leave reviews and use the owner dashboard for your
              business.
            </p>

            {/* Full Name */}
            <div className="mb-10">
              <label className="form-label">
                Full Name
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <input
                  type="text"
                  name="firstName"
                  value={formData.firstName}
                  placeholder="First"
                  className="input-field"
                  onChange={handleChange}
                  required
                />
                <input
                  type="text"
                  name="lastName"
                  value={formData.lastName}
                  placeholder="Last"
                  className="input-field"
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            {/* Email & Phone */}
            <div className="mb-10">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="form-label">
                    Email
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    className="input-field"
                    onChange={handleChange}
                    required
                  />
                </div>
                <div>
                  <label className="form-label">
                    Phone
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    className="input-field"
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>
            </div>

            {/* Password */}
            <div className="mb-10">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="relative">
                  <label className="form-label">
                    Create Password
                  </label>
                  <p className="text-xs text-gray-500 mb-2">
                    If you already have a Cheffington account with this email,
                    enter that same password.
                  </p>
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={formData.password}
                    className="input-field pr-10"
                    onChange={handleChange}
                    required
                    minLength={6}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-[42px] text-gray-600"
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>

                <div className="relative">
                  <label className="form-label">
                    Verify Password
                  </label>
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    className="input-field pr-10"
                    onChange={handleChange}
                    required
                    minLength={6}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmPassword(!showConfirmPassword)
                    }
                    className="absolute right-3 top-[42px] text-gray-600"
                  >
                    {showConfirmPassword ? (
                      <EyeOff size={20} />
                    ) : (
                      <Eye size={20} />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Restaurant / business / optional org for public */}
            <div className="mb-10">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="form-label">
                    {isOwner
                      ? "Business / Restaurant Name"
                      : isPublic
                        ? "Organization (optional)"
                        : "Current Restaurant or Business"}
                  </label>
                  <input
                    type="text"
                    name="currentRestaurant"
                    value={formData.currentRestaurant}
                    className="input-field"
                    onChange={handleChange}
                    required={!isPublic}
                    placeholder={isPublic ? "Optional" : undefined}
                  />
                </div>
                {!isOwner ? (
                  <div>
                    <label className="form-label">Restaurant link</label>
                    <input
                      type="text"
                      name="currentRestaurantUrl"
                      value={formData.currentRestaurantUrl}
                      className="input-field"
                      onChange={handleChange}
                      placeholder="https://restaurant-website.com"
                    />
                  </div>
                ) : null}
                <div>
                  <label className="form-label">
                    Website
                  </label>
                  <input
                    type="url"
                    name="website"
                    value={formData.website}
                    className="input-field"
                    onChange={handleChange}
                  />
                </div>
              </div>
            </div>

            {(isChef || isPublic) && (
              <div className="mb-10 space-y-6">
                <div>
                  <label className="form-label">About</label>
                  <textarea
                    name="bio"
                    value={formData.bio}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, bio: e.target.value }))
                    }
                    className="input-field min-h-32"
                    maxLength={4000}
                    placeholder="Who you are, what you’re into, CV highlights..."
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div>
                    <label className="form-label">Instagram URL</label>
                    <input
                      type="url"
                      name="instagramUrl"
                      value={formData.instagramUrl}
                      className="input-field"
                      onChange={handleChange}
                    />
                  </div>
                  <div>
                    <label className="form-label">Facebook URL</label>
                    <input
                      type="url"
                      name="facebookUrl"
                      value={formData.facebookUrl}
                      className="input-field"
                      onChange={handleChange}
                    />
                  </div>
                  <div>
                    <label className="form-label">Spotify URL</label>
                    <input
                      type="url"
                      name="spotifyUrl"
                      value={formData.spotifyUrl}
                      className="input-field"
                      onChange={handleChange}
                    />
                  </div>
                </div>
              </div>
            )}

            {isChef && (
              <div className="mb-10">
                <label className="form-label">
                  Job Title
                </label>
                <input
                  type="text"
                  name="jobTitle"
                  value={formData.jobTitle}
                  className="input-field"
                  onChange={handleChange}
                  required={isChef}
                />
              </div>
            )}

            {/* Address */}
            <div className="mb-10">
              <label className="form-label">
                {isOwner
                  ? "Business Address"
                  : isPublic
                    ? "Your Address"
                    : "Restaurant Address (optional)"}
              </label>

              <input
                type="text"
                name="addressLine1"
                value={formData.addressLine1}
                placeholder="Address Line 1"
                className="input-field"
                onChange={handleChange}
                required={!isChef}
              />

              <input
                type="text"
                name="addressLine2"
                value={formData.addressLine2}
                placeholder="Address Line 2"
                className="input-field"
                onChange={handleChange}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  name="city"
                  value={formData.city}
                  placeholder="City"
                  className="input-field"
                  onChange={handleChange}
                  required={!isChef}
                />
                <input
                  name="state"
                  value={formData.state}
                  placeholder="State"
                  className="input-field"
                  onChange={handleChange}
                  required={!isChef}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input
                  name="zipCode"
                  value={formData.zipCode}
                  placeholder="Zip Code"
                  className="input-field"
                  onChange={handleChange}
                  required={!isChef}
                />
                <input
                  name="country"
                  value={formData.country}
                  placeholder="Country"
                  className="input-field"
                  onChange={handleChange}
                  required={!isChef}
                />
              </div>
            </div>

            {(isChef || isOwner) && (
              <>
                {isChef ? (
                  <p className="mb-6 text-base font-bold text-black">
                    To join, you must provide ONE of the following: Professional
                    Email, LinkedIn Profile, or Proof of Employment
                  </p>
                ) : null}

                {isChef ? (
                  <div className="mb-10">
                    <label className="form-label">
                      Professional / Business Email
                    </label>
                    <input
                      type="email"
                      name="professionalEmail"
                      value={formData.professionalEmail}
                      placeholder="e.g. chef@yourrestaurant.com"
                      className="input-field"
                      onChange={handleChange}
                    />
                  </div>
                ) : null}

                {isChef ? (
                  <div className="mb-10">
                    <label className="form-label">LinkedIn Profile</label>
                    <input
                      type="text"
                      name="linkedinUrl"
                      value={formData.linkedinUrl}
                      placeholder="https://www.linkedin.com/in/your-name"
                      className="input-field"
                      onChange={handleChange}
                    />
                  </div>
                ) : null}

                <div className="mb-10">
                  <label className="form-label">
                    {isOwner
                      ? "Business Verification Documents"
                      : "Upload Proof of Employment"}{" "}
                    — documents and images (up to {APPLICATION_DOC_MAX_FILES})
                  </label>
                  {isChef ? (
                    <p className="mb-3 text-sm text-gray-600">
                      Don&apos;t have a work email or LinkedIn? Upload a pay stub or
                      proof of employment here.
                    </p>
                  ) : null}
                  <input
                    type="file"
                    multiple
                    accept=".pdf,image/jpeg,image/png,image/webp"
                    className="input-field"
                    onChange={(e) => {
                      const selected = Array.from(e.target.files ?? []);
                      e.target.value = "";
                      setProofUploadError("");

                      if (selected.length === 0) return;

                      const invalidType = selected.find(
                        (file) =>
                          !APPLICATION_DOC_ACCEPTED_TYPES.includes(
                            file.type as (typeof APPLICATION_DOC_ACCEPTED_TYPES)[number]
                          )
                      );
                      if (invalidType) {
                        setProofUploadError(
                          `"${invalidType.name}": use PDF, JPEG, PNG, or WebP.`
                        );
                        return;
                      }

                      const tooLarge = selected.find(
                        (file) => file.size > APPLICATION_DOC_MAX_BYTES
                      );
                      if (tooLarge) {
                        setProofUploadError(
                          `"${tooLarge.name}" must be 10 MB or smaller.`
                        );
                        return;
                      }

                      setProofFiles((prev) => {
                        const merged = [...prev, ...selected];
                        if (merged.length > APPLICATION_DOC_MAX_FILES) {
                          setProofUploadError(
                            `Maximum ${APPLICATION_DOC_MAX_FILES} files allowed.`
                          );
                          return merged.slice(0, APPLICATION_DOC_MAX_FILES);
                        }
                        return merged;
                      });
                    }}
                  />
                  {proofFiles.length > 0 ? (
                    <ul className="mt-3 space-y-2">
                      {proofFiles.map((file, index) => (
                        <li
                          key={`${file.name}-${file.size}-${index}`}
                          className="flex items-center justify-between gap-3 text-sm text-gray-700"
                        >
                          <span className="truncate">{file.name}</span>
                          <button
                            type="button"
                            className="shrink-0 text-red-600 underline"
                            onClick={() =>
                              setProofFiles((prev) =>
                                prev.filter((_, i) => i !== index)
                              )
                            }
                          >
                            Remove
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {proofUploadError ? (
                    <p className="text-sm mt-2 text-red-600">{proofUploadError}</p>
                  ) : null}
                </div>

                {isChef ? (
                  <p className="mb-4 text-base text-black">
                    Don&apos;t have a professional email, LinkedIn, or proof of
                    employment? Send us a note.
                  </p>
                ) : null}

                {isChef ? (
                  <div className="mb-10">
                    <label className="form-label">Notes (optional)</label>
                    <textarea
                      name="credentialNotes"
                      value={formData.credentialNotes}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          credentialNotes: e.target.value,
                        }))
                      }
                      className="input-field min-h-28"
                      maxLength={2000}
                      placeholder="Anything else we should know about your work?"
                    />
                  </div>
                ) : null}
              </>
            )}

            {/* Print Name */}
            <div className="mb-8">
              <label className="form-label">
                Print Name
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <input
                  name="printFirstName"
                  value={formData.printFirstName}
                  placeholder="First"
                  className="input-field"
                  onChange={handleChange}
                  required
                />
                <input
                  name="printLastName"
                  value={formData.printLastName}
                  placeholder="Last"
                  className="input-field"
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="mb-4">
              <label>
                <input
                  type="checkbox"
                  name="declarationAccepted"
                  checked={formData.declarationAccepted}
                  onChange={handleChange}
                  required
                />{" "}
                Declaration
              </label>
            </div>

            <div className="mb-4">
              <label>
                <input
                  type="checkbox"
                  name="termsAccepted"
                  checked={formData.termsAccepted}
                  onChange={handleChange}
                  required
                />{" "}
                Terms
              </label>
            </div>

            <p className="mb-10 text-xs text-gray-500 tracking-normal">
              *We will never share or sell your personal information.
            </p>

            <div className="md:py-8 py-6 flex justify-center">
              <Button
                type="submit"
                title={loading ? "Loading..." : "CREATE PROFILE"}
              />
            </div>
          </form>
        </div>
      </section>

      {showPopup && (
        <WelcomePopup
          onClose={handleClosePopup}
          onContactClick={handleContactClick}
        />
      )}
    </>
  );
};

export default JoinToCreateProfileForm;

import type {
  PublicRestaurant,
  PublicRestaurantListResponse,
  PublicRestaurantResponse,
} from "@/types/restaurant";
import type { ChefProfile } from "@/types/chef";
import type {
  FeaturedReviewsResponse,
  MyReviewsResponse,
  RestaurantReviewsResponse,
  ReviewSummaryResponse,
  SubmitReviewResponse,
} from "@/types/review";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api";

export type ApplicationType = "chef" | "business_owner" | "public";

export const APPLICATION_DOC_ACCEPTED_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const APPLICATION_DOC_MAX_BYTES = 10 * 1024 * 1024;

export const APPLICATION_DOC_MAX_FILES = 10;

export async function uploadApplicationDocument(
  file: File,
  firstName: string,
  lastName: string,
  applicationType: ApplicationType
) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("firstName", firstName);
  formData.append("lastName", lastName);
  formData.append("applicationType", applicationType);

  const res = await fetch(`${API_BASE_URL}/chef-applications/upload-document`, {
    method: "POST",
    body: formData,
  });

  const data = (await res.json()) as {
    success: boolean;
    data?: { publicUrl: string; displayUrl?: string };
    message?: string;
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to upload document");
  }

  return data.data!;
}

export async function uploadApplicationDocuments(
  files: File[],
  firstName: string,
  lastName: string,
  applicationType: ApplicationType
) {
  const results = await Promise.all(
    files.map((file) =>
      uploadApplicationDocument(file, firstName, lastName, applicationType)
    )
  );
  return results.map((r) => r.publicUrl);
}

export async function submitApplication(body: Record<string, unknown>) {
  const res = await fetch(`${API_BASE_URL}/chef-applications`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.message || data.errors?.join?.(", ") || "Request failed");
  }
  return data;
}

export async function getPublishedRestaurants() {
  const res = await fetch(`${API_BASE_URL}/restaurants`, {
    cache: "no-store",
  });
  const data = (await res.json()) as PublicRestaurantListResponse & {
    message?: string;
  };
  if (!res.ok) {
    throw new Error(data.message || "Failed to load restaurants");
  }
  return data;
}

/** Search published restaurants by name/city/state (affiliation picker). */
export async function searchPublishedRestaurants(q: string, limit = 40) {
  const query = String(q || "").trim();
  if (!query) {
    return { success: true, count: 0, data: [] as PublicRestaurant[] };
  }
  const params = new URLSearchParams({
    q: query,
    limit: String(limit),
  });
  const res = await fetch(`${API_BASE_URL}/restaurants?${params}`, {
    cache: "no-store",
  });
  const data = (await res.json()) as PublicRestaurantListResponse & {
    message?: string;
  };
  if (!res.ok) {
    throw new Error(data.message || "Failed to search restaurants");
  }
  return data;
}

/** Load specific published restaurants by id (selected affiliations). */
export async function getPublishedRestaurantsByIds(ids: string[]) {
  const unique = [
    ...new Set(ids.map((id) => String(id || "").trim()).filter(Boolean)),
  ];
  if (unique.length === 0) {
    return { success: true, count: 0, data: [] as PublicRestaurant[] };
  }
  const params = new URLSearchParams({ ids: unique.join(",") });
  const res = await fetch(`${API_BASE_URL}/restaurants?${params}`, {
    cache: "no-store",
  });
  const data = (await res.json()) as PublicRestaurantListResponse & {
    message?: string;
  };
  if (!res.ok) {
    throw new Error(data.message || "Failed to load restaurants");
  }
  return data;
}

/** Paid restaurant cards for SPONSORED RESULTS on /restaurants (by ad target region). */
export async function getSponsoredSearchRestaurants(
  region: string,
  coords?: { lat?: number | null; lng?: number | null }
) {
  const key = String(region || "").trim();
  const lat = coords?.lat;
  const lng = coords?.lng;
  const hasCoords =
    lat != null &&
    lng != null &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lng));
  if (!key && !hasCoords) {
    return { success: true as const, count: 0, data: [] as PublicRestaurant[], region: key };
  }

  const params = new URLSearchParams();
  if (key) params.set("region", key);
  if (hasCoords) {
    params.set("lat", String(Number(lat)));
    params.set("lng", String(Number(lng)));
  }
  const res = await fetch(
    `${API_BASE_URL}/advertising/sponsored-search?${params.toString()}`,
    { cache: "no-store" }
  );

  const data = (await res.json()) as PublicRestaurantListResponse & {
    message?: string;
    region?: string;
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to load sponsored search results");
  }

  return {
    success: true as const,
    count: data.count ?? data.data?.length ?? 0,
    data: data.data ?? [],
    region: data.region ?? key,
  };
}

export async function getPublishedRestaurant(id: string) {
  const res = await fetch(`${API_BASE_URL}/restaurants/${id}`, {
    cache: "no-store",
  });
  const data = (await res.json()) as PublicRestaurantResponse & {
    message?: string;
  };
  if (!res.ok) {
    throw new Error(data.message || "Restaurant not found");
  }
  return data;
}

export async function getRestaurantReviews(restaurantId: string, page = 1) {
  const res = await fetch(
    `${API_BASE_URL}/restaurants/${restaurantId}/reviews?page=${page}&limit=20`,
    { cache: "no-store" }
  );
  const data = (await res.json()) as RestaurantReviewsResponse & {
    message?: string;
  };
  if (!res.ok) {
    throw new Error(data.message || "Failed to load reviews");
  }
  return data;
}

export async function getFeaturedReviews(limit = 4) {
  const res = await fetch(
    `${API_BASE_URL}/restaurants/reviews/featured?limit=${limit}`,
    { cache: "no-store" }
  );
  const data = (await res.json()) as FeaturedReviewsResponse & {
    message?: string;
  };
  if (!res.ok) {
    throw new Error(data.message || "Failed to load featured reviews");
  }
  return data;
}

export async function getRestaurantReviewSummary(restaurantId: string) {
  const res = await fetch(
    `${API_BASE_URL}/restaurants/${restaurantId}/reviews/summary`,
    { cache: "no-store" }
  );
  const data = (await res.json()) as ReviewSummaryResponse & {
    message?: string;
  };
  if (!res.ok) {
    throw new Error(data.message || "Failed to load review summary");
  }
  return data;
}

export async function submitReview(
  body: {
    restaurantId: string;
    comment: string;
    title?: string;
    media?: Array<{
      url: string;
      type: "image" | "video";
      mimeType?: string;
      originalName?: string;
    }>;
  },
  chefToken: string
) {
  const res = await fetch(`${API_BASE_URL}/reviews`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${chefToken}`,
    },
    body: JSON.stringify(body),
  });
  const data = (await res.json()) as SubmitReviewResponse & {
    message?: string;
    errors?: string[];
  };
  if (!res.ok) {
    throw new Error(
      data.errors?.join?.(", ") || data.message || "Failed to submit review"
    );
  }
  return data;
}

export const REVIEW_MEDIA_ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/webm",
  "video/quicktime",
] as const;

export const REVIEW_MEDIA_MAX_FILES = 5;
export const REVIEW_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const REVIEW_VIDEO_MAX_BYTES = 50 * 1024 * 1024;

export async function uploadReviewMedia(
  file: File,
  restaurantId: string,
  chefToken: string
) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("restaurantId", restaurantId);

  const res = await fetch(`${API_BASE_URL}/reviews/upload-media`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${chefToken}`,
    },
    body: formData,
  });

  const data = (await res.json()) as {
    success: boolean;
    data?: {
      url: string;
      displayUrl?: string;
      type: "image" | "video";
      mimeType?: string;
      originalName?: string;
      key?: string;
    };
    message?: string;
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to upload media");
  }

  return data.data!;
}

export async function getMyReviews(chefToken: string) {
  const res = await fetch(`${API_BASE_URL}/reviews/me`, {
    headers: { Authorization: `Bearer ${chefToken}` },
    cache: "no-store",
  });
  const data = (await res.json()) as MyReviewsResponse & { message?: string };
  if (!res.ok) {
    throw new Error(data.message || "Failed to load your reviews");
  }
  return data;
}

export async function uploadChefProfilePhoto(chefToken: string, file: File) {
  const formData = new FormData();
  formData.append("file", file);

  const res = await fetch(`${API_BASE_URL}/chef/uploads/profile-photo`, {
    method: "POST",
    headers: { Authorization: `Bearer ${chefToken}` },
    body: formData,
  });

  const data = (await res.json()) as {
    success: boolean;
    data?: { profilePhotoUrl: string; storedUrl?: string };
    message?: string;
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to upload profile photo");
  }

  return data;
}

export async function getChefMe(chefToken: string) {
  const res = await fetch(`${API_BASE_URL}/auth/chef-me`, {
    headers: { Authorization: `Bearer ${chefToken}` },
    cache: "no-store",
  });
  const data = (await res.json()) as {
    success: boolean;
    chef?: ChefProfile;
    message?: string;
  };
  if (!res.ok) {
    throw new Error(data.message || "Failed to load chef profile");
  }
  return data.chef;
}

export async function updateChefMe(
  chefToken: string,
  body: Partial<
    Pick<
      ChefProfile,
      | "firstName"
      | "lastName"
      | "jobTitle"
      | "currentRestaurant"
      | "currentRestaurantUrl"
      | "website"
      | "phone"
      | "bio"
      | "instagramUrl"
      | "facebookUrl"
      | "spotifyUrl"
      | "affiliatedRestaurantIds"
    >
  >
) {
  const res = await fetch(`${API_BASE_URL}/auth/chef-me`, {
    method: "PATCH",
    headers: {
      Authorization: `Bearer ${chefToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const data = (await res.json()) as {
    success: boolean;
    chef?: ChefProfile;
    message?: string;
  };

  if (!res.ok || !data.chef) {
    throw new Error(data.message || "Failed to update profile");
  }

  return data.chef;
}

export type PublicChef = {
  _id: string;
  firstName?: string;
  lastName?: string;
  jobTitle?: string;
  currentRestaurant?: string;
  currentRestaurantUrl?: string;
  bio?: string;
  website?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  spotifyUrl?: string;
  profilePhotoUrl?: string;
  affiliatedRestaurantIds?: string[];
  applicationType?: "chef" | "business_owner" | "public";
  affiliatedRestaurants?: {
    _id: string;
    name: string;
    city?: string;
    state?: string;
    cuisine?: string;
    images?: string[];
    searchHeroUrl?: string;
  }[];
  ownedRestaurants?: {
    _id: string;
    name: string;
    city?: string;
    state?: string;
    cuisine?: string;
    images?: string[];
    searchHeroUrl?: string;
  }[];
  relatedRestaurantIds?: string[];
  reviews?: {
    _id: string;
    title?: string;
    comment?: string;
    createdAt?: string;
    updatedAt?: string;
    media?: Array<{
      url: string;
      type: "image" | "video";
      mimeType?: string;
      originalName?: string;
    }>;
    restaurant?: {
      id: string;
      name: string;
      city?: string;
      state?: string;
    };
  }[];
};

export async function searchPublicChefs(q: string) {
  const params = new URLSearchParams({ q: q.trim(), limit: "20" });
  const res = await fetch(`${API_BASE_URL}/chefs?${params}`, {
    cache: "no-store",
  });
  const data = (await res.json()) as {
    success: boolean;
    data?: PublicChef[];
    message?: string;
  };
  if (!res.ok) {
    throw new Error(data.message || "Failed to search chefs");
  }
  return data.data ?? [];
}

export async function getPublicChef(id: string) {
  const res = await fetch(`${API_BASE_URL}/chefs/${id}`, {
    cache: "no-store",
  });
  const data = (await res.json()) as {
    success: boolean;
    data?: PublicChef;
    message?: string;
  };
  if (!res.ok || !data.data) {
    throw new Error(data.message || "Chef not found");
  }
  return data.data;
}

export type RestaurantClaimPayload = {
  restaurantId: string;
  claimantName: string;
  claimantEmail: string;
  claimantPhone: string;
  relationshipToBusiness:
    | "owner"
    | "manager"
    | "authorized_representative"
    | "other";
  jobTitle?: string;
  proofSummary: string;
  proofDocumentUrls?: string[];
};

export const CLAIM_ATTACHMENT_ACCEPTED_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const CLAIM_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;

export async function uploadRestaurantClaimAttachment(
  file: File,
  claimantName: string,
  restaurantId: string
) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("claimantName", claimantName);
  formData.append("restaurantId", restaurantId);

  const res = await fetch(`${API_BASE_URL}/restaurant-claims/upload-attachment`, {
    method: "POST",
    body: formData,
  });

  const data = (await res.json()) as {
    success: boolean;
    data?: { publicUrl: string; displayUrl?: string; key?: string };
    message?: string;
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to upload attachment");
  }

  return data.data!;
}

export async function submitRestaurantClaim(body: RestaurantClaimPayload) {
  const res = await fetch(`${API_BASE_URL}/restaurant-claims`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = (await res.json()) as {
    success: boolean;
    message?: string;
    data?: { _id: string };
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to submit claim");
  }

  return data;
}

export type RestaurantSuggestionPayload = {
  submitterName?: string;
  submitterEmail?: string;
  name: string;
  cuisine: string;
  city: string;
  phone?: string;
  website?: string;
  menuUrl?: string;
  addressLine1?: string;
  addressLine2?: string;
  state?: string;
  zipCode?: string;
  country?: string;
  description?: string;
  features?: string[];
};

export async function submitRestaurantSuggestion(
  body: RestaurantSuggestionPayload
) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const token =
    typeof window !== "undefined"
      ? window.localStorage.getItem("chefToken")
      : null;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE_URL}/restaurant-suggestions`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  const data = (await res.json()) as {
    success: boolean;
    message?: string;
    data?: { _id: string; status: string };
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to submit restaurant");
  }

  return data;
}

export const ADVERTISING_ASSET_ACCEPTED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

export const ADVERTISING_ASSET_MAX_BYTES = 5 * 1024 * 1024;

export async function getAdPlacements() {
  const res = await fetch(`${API_BASE_URL}/advertising/placements`, {
    cache: "no-store",
  });

  const data = (await res.json()) as {
    success: boolean;
    data?: import("@/types/advertising").AdPricingPayload;
    message?: string;
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to load ad placements");
  }

  return data.data ?? { columns: [], rows: [], placements: [] };
}

export async function getAdPlacementAvailability(
  placementKey: string,
  targetRegionKey: string
) {
  const params = new URLSearchParams({
    placementKey,
    targetRegionKey,
  });
  const res = await fetch(
    `${API_BASE_URL}/advertising/availability?${params.toString()}`,
    { cache: "no-store" }
  );

  const data = (await res.json()) as {
    success: boolean;
    data?: import("@/types/advertising").AdPlacementAvailability;
    message?: string;
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to check placement availability");
  }

  return (
    data.data ?? {
      available: true,
      conflictType: null,
      message: null,
    }
  );
}

export async function getAdTargetRegions() {
  const res = await fetch(`${API_BASE_URL}/advertising/regions`, {
    cache: "no-store",
  });

  const data = (await res.json()) as {
    success: boolean;
    data?: import("@/types/advertising").AdTargetRegion[];
    message?: string;
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to load ad target regions");
  }

  return data.data ?? [];
}

/** Q5 — monthly plans for each active ad placement (empty when feature flag is off). */
export async function getChefSubscriptionPlans() {
  const res = await fetch(`${API_BASE_URL}/advertising/subscription-plans`, {
    cache: "no-store",
  });

  const data = (await res.json()) as {
    success: boolean;
    data?: import("@/types/advertising").ChefSubscriptionPlan[];
    message?: string;
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to load subscription plans");
  }

  return data.data ?? [];
}

export async function getAdTargetRegionMapping() {
  const res = await fetch(`${API_BASE_URL}/advertising/regions?scope=mapping`, {
    cache: "no-store",
  });

  const data = (await res.json()) as {
    success: boolean;
    data?: import("@/lib/ad-target-region").TargetRegionMapping[];
    message?: string;
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to load ad target region mapping");
  }

  return data.data ?? [];
}

export async function uploadAdvertisingAsset(file: File, businessName: string) {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("businessName", businessName);

  const res = await fetch(`${API_BASE_URL}/advertising/upload-asset`, {
    method: "POST",
    body: formData,
  });

  const data = (await res.json()) as {
    success: boolean;
    data?: { publicUrl: string; displayUrl?: string; key?: string };
    message?: string;
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to upload ad image");
  }

  return data.data!;
}

export async function createAdCheckoutSession(
  body: import("@/types/advertising").AdRequestPayload
) {
  const res = await fetch(`${API_BASE_URL}/advertising/checkout-session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = (await res.json()) as {
    success: boolean;
    message?: string;
    data?: import("@/types/advertising").AdCheckoutSessionResponse;
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to start payment");
  }

  if (!data.data?.checkoutUrl) {
    throw new Error("Payment could not be started. Please try again.");
  }

  return data.data;
}

/**
 * Q5 — Chef subscription checkout (monthly auto-renew).
 * Only available when CHEF_SUBSCRIPTIONS_ENABLED=true on the backend.
 * Uses the same payload shape as the one-time checkout.
 */
export async function createAdSubscriptionCheckoutSession(
  body: import("@/types/advertising").AdRequestPayload
) {
  const res = await fetch(
    `${API_BASE_URL}/advertising/subscription-checkout-session`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }
  );

  const data = (await res.json()) as {
    success: boolean;
    message?: string;
    data?: import("@/types/advertising").AdCheckoutSessionResponse & {
      billingMode?: string;
    };
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to start subscription checkout");
  }

  if (!data.data?.checkoutUrl) {
    throw new Error("Subscription checkout could not be started. Please try again.");
  }

  return data.data;
}

export async function getAdCheckoutSessionStatus(sessionId: string) {
  const res = await fetch(
    `${API_BASE_URL}/advertising/checkout-session/${encodeURIComponent(sessionId)}/status`,
    { cache: "no-store" }
  );

  const data = (await res.json()) as {
    success: boolean;
    message?: string;
    data?: import("@/types/advertising").AdCheckoutStatusResponse;
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to verify payment");
  }

  return data.data!;
}

export async function submitAdRequest(
  body: import("@/types/advertising").AdRequestPayload
) {
  const res = await fetch(`${API_BASE_URL}/advertising/requests`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = (await res.json()) as {
    success: boolean;
    message?: string;
    emailWarning?: string | null;
    data?: { _id: string };
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to submit advertising request");
  }

  return data;
}

/** IP-estimated visitor coords for ad targeting when GPS is unavailable. */
export async function getVisitorGeoFromIp(): Promise<{
  lat: number;
  lng: number;
} | null> {
  try {
    const res = await fetch(`${API_BASE_URL}/advertising/visitor-geo`, {
      cache: "no-store",
    });
    const data = (await res.json()) as {
      success?: boolean;
      data?: { lat?: number; lng?: number } | null;
    };
    if (!res.ok || !data?.data) return null;
    const lat = Number(data.data.lat);
    const lng = Number(data.data.lng);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      Math.abs(lat) > 90 ||
      Math.abs(lng) > 180
    ) {
      return null;
    }
    return { lat, lng };
  } catch {
    return null;
  }
}

export async function getActiveAd(
  slot: string,
  region?: string | null,
  options?: { strictRegion?: boolean; lat?: number | null; lng?: number | null }
): Promise<import("@/types/advertising").ActiveAdSlotResponse> {
  const params = new URLSearchParams();
  const regionKey = String(region || "").trim();
  if (regionKey) {
    params.set("region", regionKey);
  }
  if (options?.strictRegion) {
    params.set("strictRegion", "1");
  }
  const lat = options?.lat;
  const lng = options?.lng;
  if (
    lat != null &&
    lng != null &&
    Number.isFinite(Number(lat)) &&
    Number.isFinite(Number(lng))
  ) {
    params.set("lat", String(Number(lat)));
    params.set("lng", String(Number(lng)));
  }

  const query = params.toString();
  const url = `${API_BASE_URL}/advertising/active/${encodeURIComponent(slot)}${
    query ? `?${query}` : ""
  }`;

  const res = await fetch(url, {
    cache: "no-store",
  });

  const data = (await res.json()) as {
    success: boolean;
    data?: import("@/types/advertising").ActiveAdCampaign | null;
    ads?: import("@/types/advertising").ActiveAdCampaign[];
    slotSize?: import("@/types/advertising").AdSlotSize | null;
    rotationIntervalMs?: number;
    message?: string;
  };

  if (!res.ok) {
    throw new Error(data.message || "Failed to load ad");
  }

  const primary = data.data ?? null;
  const adsFromApi = Array.isArray(data.ads)
    ? data.ads.filter((item) => Boolean(item?.imageUrl))
    : [];
  const ads =
    adsFromApi.length > 0 ? adsFromApi : primary?.imageUrl ? [primary] : [];

  const rotationParsed = Number(data.rotationIntervalMs);
  const rotationIntervalMs =
    Number.isFinite(rotationParsed) && rotationParsed >= 5000
      ? rotationParsed
      : 25000;

  return {
    ad: ads[0] ?? primary,
    ads,
    slotSize: data.slotSize ?? null,
    rotationIntervalMs,
  };
}

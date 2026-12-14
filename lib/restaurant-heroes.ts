type HeroFields = {
  images?: string[];
  pageHeroUrl?: string;
  searchHeroUrl?: string;
};

function firstImage(images?: string[]) {
  const url = images?.[0]?.trim();
  return url || "";
}

/** Wide banner on the restaurant page. Existing listings keep the first photo. */
export function restaurantPageHero(restaurant: HeroFields) {
  return restaurant.pageHeroUrl?.trim() || firstImage(restaurant.images);
}

/** Thumbnail on search results and listing cards. Existing listings keep the first photo. */
export function restaurantSearchHero(restaurant: HeroFields) {
  return restaurant.searchHeroUrl?.trim() || firstImage(restaurant.images);
}

import 'server-only';
import getPlacesWithWeather from './getPlacesWithWeather';

function hasTemperature(weather?: Weather | null): weather is Weather {
  return !!weather && Number.isFinite(Number.parseFloat(String(weather.temp ?? '')));
}

export default async function getPlaceWeather(url: string, lang: string, weather?: Weather | null): Promise<Weather | undefined> {
  // Both endpoints read the stored conditions. Avoid fetching the first listing for a complete detail.
  if (hasTemperature(weather) && weather.main && weather.icon && weather.description) return weather;
  try {
    const places = await getPlacesWithWeather(lang);
    const stored = places.find(place => place.url === url)?.weather;
    if (hasTemperature(stored)) return stored;
  } catch {
    // Continue with detail data when the listing is unavailable.
  }
  if (hasTemperature(weather)) return weather;
  return undefined;
}

export type WeatherData = {
  current: {
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    weather_code: number;
    wind_speed_10m: number;
    is_day: number;
    time: string;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation_probability: number[];
    weather_code: number[];
  };
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    weather_code: number[];
    sunrise: string[];
    sunset: string[];
    precipitation_probability_max: number[];
  };
  timezone: string;
  utc_offset_seconds: number;
};
export function condition(code: number) {
  return code === 0
    ? 'Clear skies'
    : code <= 2
      ? 'Partly cloudy'
      : code === 3
        ? 'Overcast'
        : code <= 48
          ? 'Foggy'
          : code <= 57
            ? 'Drizzle'
            : code <= 67
              ? 'Rain'
              : code <= 77
                ? 'Snow'
                : code <= 82
                  ? 'Rain showers'
                  : code <= 86
                    ? 'Snow showers'
                    : 'Thunderstorms';
}
export function weatherKind(code: number) {
  return code === 0
    ? 'sun'
    : code <= 2
      ? 'partly'
      : code === 3
        ? 'cloud'
        : code <= 48
          ? 'fog'
          : code <= 67
            ? 'rain'
            : code <= 77
              ? 'snow'
              : code <= 82
                ? 'rain'
                : code <= 86
                  ? 'snow'
                  : 'storm';
}

/* global mapboxgl */
/**
 * Карта маршрута тура.
 *
 * Токен Mapbox больше не зашит в код: он приходит из переменной окружения
 * MAPBOX_ACCESS_TOKEN и попадает на страницу через data-атрибут элемента карты
 * (инлайновый <script> заблокировала бы политика CSP). Без токена карта просто
 * не рисуется — остальная страница работает как ни в чём не бывало.
 */
export const displayMap = (locations, token, style) => {
  if (!token || typeof mapboxgl === 'undefined') {
    return;
  }

  mapboxgl.accessToken = token;
  const map = new mapboxgl.Map({
    container: 'map',
    style: style || 'mapbox://styles/mapbox/streets-v12',
    scrollZoom: false,
  });

  const bounds = new mapboxgl.LngLatBounds();

  locations.forEach((loc) => {
    const el = document.createElement('div');
    el.className = 'marker';

    new mapboxgl.Marker({
      element: el,
      anchor: 'bottom',
    })
      .setLngLat(loc.coordinates)
      .addTo(map);

    new mapboxgl.Popup({
      offset: 30,
    })
      .setLngLat(loc.coordinates)
      .setHTML(`<p>Day ${loc.day}: ${loc.description}</p>`)
      .addTo(map);

    bounds.extend(loc.coordinates);
  });

  map.fitBounds(bounds, {
    padding: {
      top: 200,
      bottom: 150,
      left: 100,
      right: 100,
    },
  });
};

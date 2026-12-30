import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useRef, useEffect } from "react";
import type { Place, Road } from "./explorer";
export default function TravelMap({
  start,
  end,
  spots,
  road,
  choose,
}: {
  start?: Place;
  end?: Place;
  spots: Place[];
  road?: Road;
  choose: (s: Place) => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  useEffect(() => {
    const m = (map.current = L.map(node.current!).setView([20.6, 78.9], 5));
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(m);
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(node.current!);
    return () => {
      observer.disconnect();
      m.remove();
    };
  }, []);
  useEffect(() => {
    const m = map.current!,
      layer = L.featureGroup().addTo(m);
    function mark(p: Place, label: string, spot = false) {
      const title = document.createElement("span");
      title.textContent = p.name;
      const marker = L.marker([p.lat, p.lon], {
        title: p.name,
        icon: L.divIcon({
          html: label,
          className: spot ? "pin sight" : "pin",
          iconSize: [30, 30],
        }),
      })
        .bindTooltip(title)
        .addTo(layer);
      if (spot) marker.on("click", () => choose(p));
    }
    if (road)
      L.polyline(road.line, { color: "#08635d", weight: 5 }).addTo(layer);
    if (!road) spots.forEach((s, i) => mark(s, String(i + 1), true));
    if (start) mark(start, "A");
    if (end) mark(end, "B");
    if (layer.getBounds().isValid())
      m.fitBounds(layer.getBounds(), { padding: [36, 36], maxZoom: 14 });
    return () => {
      layer.remove();
    };
  }, [start, end, spots, road, choose]);
  return (
    <div
      ref={node}
      aria-label="Travel map"
      className="h-[360px] sm:h-[445px] rounded-3xl z-0"
    />
  );
}

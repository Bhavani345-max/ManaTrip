import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useRef, useEffect, useState } from "react";
import {
  Map as Street,
  Satellite,
  PersonStanding,
  LocateFixed,
  ArrowUpRight,
} from "lucide-react";
import type { Place, Road } from "./types";
const home = { lat: 20.6, lon: 78.9 };
export default function TravelMap({
  start,
  end,
  road,
}: {
  start?: Place;
  end?: Place;
  road?: Road;
}) {
  const node = useRef<HTMLDivElement>(null),
    map = useRef<L.Map | null>(null);
  const [satellite, toggle] = useState(false),
    [pin, select] = useState(home),
    [failed, fail] = useState(false);
  const view = useRef(() => {});
  useEffect(() => {
    const m = (map.current = L.map(node.current!, {
      zoomControl: false,
    }).setView([home.lat, home.lon], 5));
    L.control.zoom({ position: "bottomright" }).addTo(m);
    m.on("click", (e) =>
      select({ lat: e.latlng.lat, lon: e.latlng.wrap().lng }),
    );
    const observer = new ResizeObserver(() => m.invalidateSize());
    observer.observe(node.current!);
    return () => {
      observer.disconnect();
      m.remove();
    };
  }, []);
  useEffect(() => {
    const m = map.current!;
    fail(false);
    const tiles = L.tileLayer(
      satellite
        ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        : "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        maxNativeZoom: satellite ? 18 : 19,
        attribution: satellite
          ? "Imagery © Esri, Maxar, Earthstar Geographics, GIS User Community"
          : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      },
    );
    tiles
      .on("tileerror", () => fail(true))
      .on("tileload", () => fail(false))
      .addTo(m);
    return () => {
      tiles.remove();
    };
  }, [satellite]);
  useEffect(() => {
    const m = map.current!,
      layer = L.featureGroup().addTo(m);
    function mark(p: Place, label: string) {
      const title = document.createElement("span");
      title.textContent = p.name;
      L.marker([p.lat, p.lon], {
        title: p.name,
        icon: L.divIcon({
          html: label,
          className: "pin " + label,
          iconSize: [32, 32],
        }),
      })
        .bindTooltip(title)
        .on("click", () => select(p))
        .addTo(layer);
    }
    if (road) {
      L.polyline(road.line, { color: "white", weight: 8, opacity: 0.85 }).addTo(
        layer,
      );
      L.polyline(road.line, { color: "#006f67", weight: 5 }).addTo(layer);
    }
    if (start) mark(start, "A");
    if (end) mark(end, "B");
    view.current = () => {
      if (layer.getBounds().isValid())
        m.fitBounds(layer.getBounds(), {
          paddingTopLeft: [48, 80],
          paddingBottomRight: [48, 54],
          maxZoom: 15,
          animate: false,
        });
      else m.setView([home.lat, home.lon], 5);
      select(end || start || home);
    };
    view.current();
    return () => {
      layer.remove();
    };
  }, [start, end, road]);
  useEffect(() => {
    const dot = L.circleMarker([pin.lat, pin.lon], {
      radius: 6,
      weight: 3,
      color: "white",
      fillColor: "#2854dd",
      fillOpacity: 1,
      interactive: false,
    }).addTo(map.current!);
    return () => {
      dot.remove();
    };
  }, [pin]);
  const position = pin.lat.toFixed(6) + ", " + pin.lon.toFixed(6);
  return (
    <section className="mapBox">
      <div className="canvas">
        <div
          ref={node}
          aria-label="Travel map"
          className="absolute inset-0 z-0"
        />
        <div className="layers">
          {["Map", "Satellite"].map((s, i) => (
            <button
              key={s}
              aria-pressed={satellite === !!i}
              onClick={() => toggle(!!i)}
            >
              {i ? <Satellite size={16} /> : <Street size={16} />}
              {s}
            </button>
          ))}
        </div>
        <button
          className="locate"
          aria-label="Fit route"
          onClick={() => view.current()}
        >
          <LocateFixed size={19} />
        </button>
        {failed && (
          <div className="tileError">
            Imagery unavailable. Try switching layers.
          </div>
        )}
      </div>
      <div className="mapFoot">
        <div>
          <small>Tap the map to inspect a point</small>
          <strong>{position}</strong>
        </div>
        <a
          className="action"
          href={
            "https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=" +
            encodeURIComponent(position.replace(" ", ""))
          }
          target="_blank"
          rel="noreferrer"
          title="Open Google Street View where available"
        >
          <PersonStanding size={18} />
          Street View <ArrowUpRight size={14} />
        </a>
      </div>
    </section>
  );
}

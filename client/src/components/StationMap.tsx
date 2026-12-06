n: "top" });
      marker.on("click", () => onSelect(station.id));
      markersRef.current.set(station.id, marker);
    }
  }, [visibleStations, readings, selectedId, onSelect]);

  useEffect(() => {
    const map = mapRef.current;
    const station = stations.find(item => item.id === selectedId);
    if (!map || !station) return;
    if (initialSelectedId.current !== selectedId) {
      initialSelectedId.current = selectedId;
      map.flyTo([station.latitude, station.longitude], Math.max(map.getZoom(), 8), { duration: 0.45 });
    }
    markersRef.current.get(selectedId)?.openPopup();
  }, [selectedId, stations]);

  const cycleSort = useCallback(() => {
    setSortOrder(current => (current === "default" ? "aqi-desc" : current === "aqi-desc" ? "aqi-asc" : "default"));
  }, []);

  return (
    <article className="aw-card aw-map-card">
      <div className="aw-section-head aw-map-heading">
        <div>
          <span className="aw-kicker">BẢN ĐỒ ĐIỂM THEO DÕI</span>
          <h2>Khu vực trên bản đồ</h2>
          <p>Chọn một điểm để mở AQI và dữ liệu theo giờ.</p>
        </div>
      </div>

      <div ref={containerRef} className="aw-leaflet-map" role="region" aria-label="Bản đồ OpenGIS.VN với dữ liệu OpenStreetMap và các khu vực theo dõi" />

      <div className="aw-map-toolbar">
        <label className="aw-map-search">
          <Search size={15} />
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Tìm khu vực hoặc tỉnh thành…" aria-label="Tìm khu vực" />
        </label>
        <select className="aw-map-city-filter" value={cityFilter} onChange={event => setCityFilter(event.target.value)} aria-label="Lọc theo tỉnh thành">
          <option value="all">Tất cả tỉnh/thành ({stations.length})</option>
          {cities.map(city => <option key={city} value={city}>{city}</option>)}
        </select>
        <button className="aw-map-sort-btn" onClick={cycleSort} title="Đổi thứ tự AQI">
          <ArrowUpDown size={14} />
          <span>{sortOrder === "aqi-desc" ? "AQI cao nhất" : sortOrder === "aqi-asc" ? "AQI thấp nhất" : "Mặc định"}</span>
        </button>
      </div>

      <div className="aw-map-list" aria-label="Danh sách khu vực">
        {visibleStations.map(station => {
          const value = readings[station.id];
          return (
            <button key={station.id} className={`aw-station-row ${station.id === selectedId ? "active" : ""}`} onClick={() => onSelect(station.id)}>
              <span className="aw-station-dot" style={{ background: aqiColorHex(value) }} />
              <span className="aw-station-copy"><strong>{stationDisplayLabel(station)}</strong></span>
              <span className="aw-station-aqi" style={{ color: aqiColorHex(value) }}>{typeof value === "number" ? value : "—"}</span>
            </button>
          );
        })}
        {visibleStations.length === 0 && <p className="aw-map-empty">Không tìm thấy khu vực phù hợp.</p>}
      </div>

      <div className="aw-map-disclaimer"><MapPin size={14} /> Tọa độ là điểm tham chiếu cho mô hình không khí, không phải vị trí cảm biến tại chỗ. Bản đồ OpenGIS.VN dùng dữ liệu OpenStreetMap và chỉ để tham khảo.</div>
    </article>
  );
}

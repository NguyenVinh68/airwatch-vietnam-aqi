> (leftMax / 4) * index);
  const rightTicks = Array.from({ length: 5 }, (_, index) => (pm25Max / 4) * index);
  const tickIndexes = Array.from(
    new Set(Array.from({ length: Math.min(5, data.length) }, (_, index) =>
      Math.round((index / Math.max(1, Math.min(5, data.length) - 1)) * (data.length - 1))
    ))
  );
  const activeIndex = hoverIndex === null ? null : Math.max(0, Math.min(data.length - 1, hoverIndex));
  const activeRow = activeIndex === null ? null : data[activeIndex];
  const activeX = activeIndex === null ? 0 : xAt(activeIndex);
  const tooltipX = Math.min(size.width - 110, Math.max(110, activeX));

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const viewX = ((event.clientX - bounds.left) / Math.max(1, bounds.width)) * size.width;
    const ratio = Math.min(1, Math.max(0, (viewX - left) / plotWidth));
    setHoverIndex(Math.round(ratio * (data.length - 1)));
  };

  const aqiPath = buildPath(data, row => row.aqi, xAt, value => yAt(value, aqiMax));
  const aqiAreaPath = aqiPath
    ? `${aqiPath} L${xAt(data.length - 1).toFixed(1)},${bottom} L${xAt(0).toFixed(1)},${bottom} Z`
    : "";
  const pm25Path = buildPath(data, row => row.pm25, xAt, value => yAt(value, pm25Max));
  const currentX = nowTimeIso
    ? xAt(data.reduce((closestIndex, row, index) =>
        Math.abs(parseBangkokTime(row.time).getTime() - parseBangkokTime(nowTimeIso).getTime()) <
        Math.abs(parseBangkokTime(data[closestIndex].time).getTime() - parseBangkokTime(nowTimeIso).getTime())
          ? index
          : closestIndex, 0))
    : null;

  return (
    <div
      ref={wrapperRef}
      className="aw-chart-wrap aw-svg-chart"
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setHoverIndex(null)}
    >
      <svg
        className="aw-chart-svg"
        viewBox={`0 0 ${size.width} ${size.height}`}
        role="img"
        aria-label={isAqi ? "Biểu đồ AQI và PM2.5 theo giờ" : "Biểu đồ các chất ô nhiễm theo giờ"}
      >
        <defs>
          <linearGradient id="airwatch-aqi-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2687d8" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#2687d8" stopOpacity="0.015" />
          </linearGradient>
        </defs>

        {leftTicks.map((tick, index) => {
          const y = yAt(tick, leftMax);
          return (
            <g key={`grid-${index}`}>
              <line x1={left} y1={y} x2={size.width - right} y2={y} stroke="#e6edf3" strokeDasharray="3 5" />
              <text x={left - 9} y={y + 3.5} textAnchor="end" className="aw-chart-axis-label">
                {Math.round(tick)}
              </text>
            </g>
          );
        })}

        {tickIndexes.map(index => (
          <text key={`time-${index}`} x={xAt(index)} y={size.height - 12} textAnchor="middle" className="aw-chart-axis-label">
            {chartTick(data[index].time)}
          </text>
        ))}

        <text x={left} y={12} className="aw-chart-axis-title">{isAqi ? "AQI US" : "µg/m³"}</text>
        {isAqi && <text x={size.width - right} y={12} textAnchor="end" className="aw-chart-axis-title">PM2.5 · µg/m³</text>}

        {isAqi && alertThreshold <= aqiMax && (
          <g>
            <line x1={left} y1={yAt(alertThreshold, aqiMax)} x2={size.width - right} y2={yAt(alertThreshold, aqiMax)} stroke="#e2a34d" strokeDasharray="5 5" strokeWidth="1.5" />
            <text x={size.width - right - 3} y={yAt(alertThreshold, aqiMax) - 6} textAnchor="end" className="aw-chart-threshold-label">Ngưỡng {alertThreshold}</text>
          </g>
        )}

        {currentX !== null && <line x1={currentX} y1={top} x2={currentX} y2={bottom} stroke="#8b9caf" strokeDasharray="3 5" />}

        {isAqi ? (
          <>
            {aqiAreaPath && <path d={aqiAreaPath} fill="url(#airwatch-aqi-fill)" stroke="none" />}
            {aqiPath && <pa
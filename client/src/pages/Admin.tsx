tton">Đăng nhập <ArrowLeft size={15} className="aw-arrow-out" /></Link>
              <Link href="/auth" className="aw-secondary-button">Tạo tài khoản AirWatch</Link>
              <small>Tài khoản đầu tiên trên máy được cấp quyền quản trị; các tài khoản sau có quyền xem dashboard.</small>
            </div>
          </section>
        )}

        {!auth.loading && !!auth.user && !isAdmin && (
          <div className="aw-admin-locked">
            <div className="aw-lock-icon">
              <CircleAlert size={23} />
            </div>
            <div>
              <h2>Tài khoản chưa có quyền quản trị</h2>
              <p>
                Đã đăng nhập với vai trò <strong>{auth.user.role}</strong>. Tài khoản này có thể xem dashboard nhưng chưa thể thay đổi danh mục điểm đo.
              </p>
              <Link href="/" className="aw-secondary-button">
                Quay về dashboard <ArrowLeft size={15} className="aw-arrow-out" />
              </Link>
            </div>
          </div>
        )}

        {isAdmin && (
          <div className="aw-admin-workspace">
            <div className="aw-admin-stats">
              <div>
                <span>ĐIỂM ĐO ĐANG LƯU</span>
                <strong>
                  {rows.length} <small className="aw-stat-sub">({activeCount} đang hiện)</small>
                </strong>
              </div>
              <div>
                <span>TRẠNG THÁI QUYỀN</span>
                <strong>
                  <i className="aw-admin-ok" /> Admin xác thực
                </strong>
              </div>
              <div>
                <span>NGUỒN DỮ LIỆU</span>
                <strong>
                  <Wind size={16} /> Open-Meteo
                </strong>
              </div>
            </div>

            <div className="aw-admin-columns">
              <form className="aw-admin-form" onSubmit={save}>
                <div className="aw-form-title">
                  <span className="aw-form-icon">
                    <Plus size={17} />
                  </span>
                  <div>
                    <h2>{draft.id ? "Chỉnh sửa điểm đo" : "Thêm điểm đo"}</h2>
                    <p>Tọa độ được dùng để truy vấn lưới dữ liệu khí quyển.</p>
                  </div>
                </div>

                {!draft.id && (
                  <div className="aw-preset-strip" aria-label="Chọn tỉnh thành gợi ý">
                    <label htmlFor="aw-city-preset">Đi nhanh tới tỉnh/thành</label>
                    <select id="aw-city-preset" value="" onChange={event => {
                      const preset = CITY_PRESETS.find(item => item.city === event.target.value);
                      if (preset) applyPreset(preset);
                    }}>
                      <option value="">Chọn tỉnh/thành để điền tọa độ</option>
                      {CITY_PRESETS.map(preset => <option key={preset.city} value={preset.city}>{preset.city}</option>)}
                    </select>
                  </div>
                )}

                <label>
                  Tên điểm đo
                  <input
                    required
                    minLength={2}
                    maxLength={100}
                    value={draft.name}
                    onChange={e => setDraft({ ...draft, name: e.target.value })}
                    placeholder="Ví dụ: Hà Nội"
                  />
                </label>

                <label>
                  Tỉnh/thành
                  <input
                    required
                    minLength={2}
                    maxLength={100}
                    value={draft.city}
                    onChange={e => setDraft({ ...draft, city: e.target.value })}
                    
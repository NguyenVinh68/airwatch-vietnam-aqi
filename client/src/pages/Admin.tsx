import { useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "wouter";
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Database,
  Eye,
  EyeOff,
  LoaderCircle,
  MapPin,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wind,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { normalizeSearchText, sampleStations, type Station } from "@/lib/air-quality";
import { trpc } from "@/lib/trpc";

type Draft = {
  id?: number;
  name: string;
  city: string;
  latitude: string;
  longitude: string;
  active: boolean;
};

const blank: Draft = { name: "", city: "Hà Nội", latitude: "", longitude: "", active: true };
const ADMIN_PAGE_SIZE = 8;

const CITY_PRESETS = [
  ...new Map(
    sampleStations.map(station => [station.city, {
      city: station.city,
      lat: String(station.latitude),
      lon: String(station.longitude),
    }])
  ).values(),
];

export default function Admin() {
  const auth = useAuth();
  const utils = trpc.useUtils();
  const isAdmin = auth.user?.role === "admin";

  const adminQuery = trpc.airwatch.admin.stations.useQuery(undefined, {
    enabled: !!auth.user && isAdmin,
    retry: false,
  });

  const invalidateAll = async () => {
    await utils.airwatch.admin.stations.invalidate();
    await utils.airwatch.stations.invalidate();
  };

  const create = trpc.airwatch.admin.createStation.useMutation({
    onSuccess: async () => {
      toast.success("Đã thêm điểm đo");
      setDraft(blank);
      await invalidateAll();
    },
    onError: error => toast.error(error.message),
  });

  const update = trpc.airwatch.admin.updateStation.useMutation({
    onSuccess: async () => {
      toast.success("Đã lưu thay đổi");
      setDraft(blank);
      await invalidateAll();
    },
    onError: error => toast.error(error.message),
  });

  const toggleActive = trpc.airwatch.admin.toggleStationActive.useMutation({
    onSuccess: async (_res, vars) => {
      toast.success(vars.active ? "Đã bật hiển thị công khai" : "Đã ẩn điểm đo khỏi dashboard");
      await invalidateAll();
    },
    onError: error => toast.error(error.message),
  });

  const remove = trpc.airwatch.admin.deleteStation.useMutation({
    onSuccess: async (_res, vars) => {
      toast.success("Đã xóa điểm đo");
      // Deleting the row that is open in the form would leave an edit pointing at nothing.
      setDraft(current => (current.id === vars.id ? blank : current));
      await invalidateAll();
    },
    onError: error => toast.error(error.message),
  });

  const seedSamples = trpc.airwatch.admin.seedSampleStations.useMutation({
    onSuccess: async result => {
      await invalidateAll();
      if (result.added > 0) {
        toast.success(`Đã bổ sung ${result.added} điểm tham khảo còn thiếu`);
      } else {
        toast.info("Tất cả điểm tham khảo đã có trong danh mục");
      }
    },
    onError: error => toast.error(error.message || "Không thể thêm điểm mẫu."),
  });

  const [draft, setDraft] = useState<Draft>(blank);
  const formRef = useRef<HTMLFormElement>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "hidden">("all");
  const [currentPage, setCurrentPage] = useState(1);

  const rows = useMemo(() => adminQuery.data ?? [], [adminQuery.data]);
  const activeCount = useMemo(() => rows.filter(r => r.active).length, [rows]);

  const filteredRows = useMemo(() => {
    const q = normalizeSearchText(searchTerm);
    return rows.filter(row => {
      if (statusFilter === "active" && !row.active) return false;
      if (statusFilter === "hidden" && row.active) return false;
      if (!q) return true;
      return normalizeSearchText(row.name).includes(q) || normalizeSearchText(row.city).includes(q);
    });
  }, [rows, searchTerm, statusFilter]);

  const pageCount = Math.max(1, Math.ceil(filteredRows.length / ADMIN_PAGE_SIZE));
  const safePage = Math.min(currentPage, pageCount);
  const paginatedRows = filteredRows.slice((safePage - 1) * ADMIN_PAGE_SIZE, safePage * ADMIN_PAGE_SIZE);

  const save = (event: FormEvent) => {
    event.preventDefault();
    const data = {
      name: draft.name.trim(),
      city: draft.city.trim(),
      latitude: Number(draft.latitude),
      longitude: Number(draft.longitude),
      active: draft.active,
    };
    if (
      data.name.length < 2 ||
      data.city.length < 2 ||
      !Number.isFinite(data.latitude) ||
      !Number.isFinite(data.longitude) ||
      Math.abs(data.latitude) > 90 ||
      Math.abs(data.longitude) > 180
    ) {
      toast.error("Kiểm tra tên (tối thiểu 2 ký tự), tỉnh/thành và tọa độ hợp lệ");
      return;
    }
    if (draft.id) {
      update.mutate({ id: draft.id, ...data });
    } else {
      create.mutate(data);
    }
  };

  const edit = (row: Station) => {
    setDraft({
      id: row.id,
      name: row.name,
      city: row.city,
      latitude: String(row.latitude),
      longitude: String(row.longitude),
      active: row.active,
    });
    // On narrow screens the form sits above the list, so bring it into view.
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    window.setTimeout(() => formRef.current?.querySelector<HTMLInputElement>("input")?.focus({ preventScroll: true }), 300);
  };

  const applyPreset = (preset: (typeof CITY_PRESETS)[number]) => {
    setDraft(prev => {
      // Keep a custom name, but replace one that was filled in by an earlier preset.
      const nameFromPreset = !prev.name.trim() || CITY_PRESETS.some(item => item.city === prev.name);
      return {
        ...prev,
        name: nameFromPreset ? preset.city : prev.name,
        city: preset.city,
        latitude: preset.lat,
        longitude: preset.lon,
      };
    });
  };

  return (
    <main className="aw-admin-page">
      <header className="aw-admin-top">
        <Link href="/" className="aw-logo">
          <span className="aw-brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" focusable="false">
              <path d="M7 19.5c2.4-4.5 6.5-7.2 12.3-7.2 2.4 0 4.3.5 5.7 1.5" />
              <path d="M5 23.5c3.2 1.6 6.5 2.4 9.9 2.4 5.7 0 9.6-2.1 12.1-6.3" />
              <path d="M12.1 13.1c.8-2.4 2.3-4.4 4.4-6.1" />
              <circle cx="22.8" cy="8.5" r="2" />
            </svg>
          </span>
          <span>
            airwatch<small>URBAN AIR OBSERVATORY</small>
          </span>
        </Link>
        <Link href="/" className="aw-back">
          <ArrowLeft size={16} /> Trở về dashboard
        </Link>
      </header>

      <section className="aw-admin-content">
        <div className="aw-admin-eyebrow">
          <ShieldCheck size={16} /> KHÔNG GIAN QUẢN TRỊ
        </div>
        <h1>Danh mục điểm đo</h1>
        <p>Quản lý tọa độ truy vấn dữ liệu chất lượng không khí công khai.</p>

        {auth.loading && (
          <div className="aw-admin-message">
            <LoaderCircle className="aw-spin" /> Đang kiểm tra phiên đăng nhập…
          </div>
        )}

        {!auth.loading && !auth.user && (
          <section className="aw-admin-locked aw-admin-login">
            <div className="aw-admin-login-main">
              <div className="aw-lock-icon"><ShieldCheck size={23} /></div>
              <span className="aw-admin-login-label">DÀNH CHO NGƯỜI QUẢN LÝ</span>
              <h2>Đăng nhập để tiếp tục</h2>
              <p>Đăng nhập bằng tài khoản AirWatch để mở khu vực quản lý danh mục. Tại đây, người quản lý có thể thêm địa điểm, cập nhật tọa độ, bật hoặc ẩn điểm đo và tìm nhanh trong danh sách.</p>
              <div className="aw-admin-login-features">
                <span><Check size={16} /> Sắp xếp danh mục theo từng trang</span>
                <span><Check size={16} /> Tìm tỉnh/thành và chỉnh sửa vị trí</span>
                <span><Check size={16} /> Kiểm soát điểm nào xuất hiện trên dashboard</span>
              </div>
            </div>
            <div className="aw-admin-login-action">
              <span className="aw-admin-login-action-label">TRUY CẬP KHU VỰC QUẢN TRỊ</span>
              <Link href="/auth" className="aw-primary-button">Đăng nhập <ArrowLeft size={15} className="aw-arrow-out" /></Link>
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
              <form ref={formRef} className="aw-admin-form" onSubmit={save}>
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
                    placeholder="Hà Nội"
                  />
                </label>

                <div className="aw-coord-inputs">
                  <label>
                    Vĩ độ
                    <input
                      required
                      type="number"
                      min="-90"
                      max="90"
                      step="any"
                      value={draft.latitude}
                      onChange={e => setDraft({ ...draft, latitude: e.target.value })}
                      placeholder="21.0285"
                    />
                  </label>
                  <label>
                    Kinh độ
                    <input
                      required
                      type="number"
                      min="-180"
                      max="180"
                      step="any"
                      value={draft.longitude}
                      onChange={e => setDraft({ ...draft, longitude: e.target.value })}
                      placeholder="105.8542"
                    />
                  </label>
                </div>

                <label className="aw-checkbox-label">
                  <input
                    type="checkbox"
                    checked={draft.active}
                    onChange={e => setDraft({ ...draft, active: e.target.checked })}
                  />
                  Hiển thị công khai trên dashboard
                </label>

                <div className="aw-form-actions">
                  <button
                    className="aw-primary-button"
                    type="submit"
                    disabled={create.isPending || update.isPending}
                  >
                    <Check size={15} />{" "}
                    {create.isPending || update.isPending
                      ? "Đang lưu…"
                      : draft.id
                        ? "Lưu thay đổi"
                        : "Thêm điểm đo"}
                  </button>
                  {draft.id && (
                    <button
                      className="aw-secondary-button"
                      type="button"
                      onClick={() => setDraft(blank)}
                    >
                      Hủy
                    </button>
                  )}
                </div>

                <div className="aw-admin-warning">
                  Thông tin vị trí chỉ xác định tọa độ tham chiếu, không xác nhận có trạm cảm biến
                  vật lý.
                </div>
              </form>

              <div className="aw-admin-list">
                <div className="aw-list-heading">
                  <div>
                    <h2>Điểm đo</h2>
                    <p>{rows.length} vị trí trong danh mục</p>
                  </div>
                  <div className="aw-list-head-actions">
                    {rows.length > 0 && rows.length < sampleStations.length && (
                      <button
                        type="button"
                        className="aw-secondary-button aw-seed-inline"
                        onClick={() => seedSamples.mutate()}
                        disabled={seedSamples.isPending}
                        title="Bổ sung các điểm tham khảo còn thiếu"
                      >
                        <Sparkles size={13} /> Bổ sung mẫu
                      </button>
                    )}
                    <MapPin size={19} />
                  </div>
                </div>

                {rows.length > 0 && (
                  <div className="aw-admin-filterbar">
                    <label className="aw-admin-search">
                      <Search size={13} />
                      <input
                        type="search"
                        value={searchTerm}
                        onChange={e => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                        placeholder="Tìm tên điểm đo hoặc tỉnh/thành…"
                      />
                    </label>
                    <div className="aw-status-filter">
                      <button
                        type="button"
                        className={statusFilter === "all" ? "active" : ""}
                        onClick={() => { setStatusFilter("all"); setCurrentPage(1); }}
                      >
                        Tất cả
                      </button>
                      <button
                        type="button"
                        className={statusFilter === "active" ? "active" : ""}
                        onClick={() => { setStatusFilter("active"); setCurrentPage(1); }}
                      >
                        Hiện
                      </button>
                      <button
                        type="button"
                        className={statusFilter === "hidden" ? "active" : ""}
                        onClick={() => { setStatusFilter("hidden"); setCurrentPage(1); }}
                      >
                        Ẩn
                      </button>
                    </div>
                  </div>
                )}

                {adminQuery.isLoading ? (
                  <div className="aw-admin-message">
                    <LoaderCircle className="aw-spin" /> Đang tải danh mục…
                  </div>
                ) : adminQuery.isError ? (
                  <div className="aw-empty-state">
                    <CircleAlert />
                    <strong>Không tải được danh mục</strong>
                    <span>
                      {adminQuery.error.message.includes("permission") ||
                      adminQuery.error.data?.code === "FORBIDDEN"
                        ? "Phiên hiện tại không có quyền admin."
                        : "Kiểm tra kết nối cơ sở dữ liệu rồi thử tải lại."}
                    </span>
                    <button
                      className="aw-secondary-button"
                      onClick={() => void adminQuery.refetch()}
                    >
                      Thử lại
                    </button>
                  </div>
                ) : rows.length === 0 ? (
                  <div className="aw-empty-state">
                    <MapPin />
                    <strong>Chưa có điểm nào</strong>
                    <span>
                      Danh mục tham khảo có đủ 34 tỉnh, thành phố Việt Nam.
                    </span>
                    <button
                      className="aw-secondary-button"
                      onClick={() => seedSamples.mutate()}
                      disabled={seedSamples.isPending}
                    >
                      {seedSamples.isPending ? (
                        <LoaderCircle className="aw-spin" />
                      ) : (
                        <Plus size={14} />
                      )}{" "}
                      Thêm {sampleStations.length} điểm tham khảo
                    </button>
                  </div>
                ) : filteredRows.length === 0 ? (
                  <div className="aw-empty-state">
                    <Search />
                    <strong>Không có điểm phù hợp</strong>
                    <span>Thử đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái.</span>
                  </div>
                ) : (
                  <>
                  <div className="aw-admin-grid">
                  {paginatedRows.map(row => (
                    <article className="aw-admin-row" key={row.id}>
                      <span className="aw-row-marker">
                        <MapPin size={17} />
                      </span>
                      <div className="aw-row-main">
                        <strong>{row.name}</strong>
                        {row.city !== row.name && <span>{row.city}</span>}
                        <span>
                          {Number(row.latitude).toFixed(4)},{" "}
                          {Number(row.longitude).toFixed(4)}
                        </span>
                      </div>
                      <button
                        type="button"
                        className={`aw-row-state ${row.active ? "enabled" : "disabled"}`}
                        onClick={() => toggleActive.mutate({ id: row.id, active: !row.active })}
                        disabled={toggleActive.isPending}
                        title={row.active ? "Nhấn để ẩn điểm đo" : "Nhấn để hiện điểm đo"}
                      >
                        {row.active ? <Eye size={11} /> : <EyeOff size={11} />}
                        {row.active ? "Hiện" : "Ẩn"}
                      </button>
                      <button
                        title="Sửa điểm đo"
                        onClick={() => edit(row)}
                        className="aw-row-action"
                      >
                        Sửa
                      </button>
                      <button
                        title="Xóa điểm đo"
                        onClick={() => {
                          if (window.confirm(`Xóa điểm “${row.name}” khỏi danh mục?`)) {
                            remove.mutate({ id: row.id });
                          }
                        }}
                        className="aw-delete-button"
                        disabled={remove.isPending}
                      >
                        <Trash2 size={15} />
                      </button>
                    </article>
                  ))}
                  </div>
                  <div className="aw-admin-pagination">
                    <span>Đang xem {filteredRows.length ? (safePage - 1) * ADMIN_PAGE_SIZE + 1 : 0}–{Math.min(safePage * ADMIN_PAGE_SIZE, filteredRows.length)} trong {filteredRows.length} điểm</span>
                    {pageCount > 1 && <nav aria-label="Chuyển trang danh mục điểm đo">
                      <button type="button" aria-label="Trang trước" onClick={() => setCurrentPage(safePage - 1)} disabled={safePage <= 1}><ChevronLeft size={16} /></button>
                      {Array.from({ length: pageCount }, (_, index) => index + 1).map(page => <button key={page} type="button" className={safePage === page ? "active" : ""} aria-current={safePage === page ? "page" : undefined} aria-label={`Trang ${page}`} onClick={() => setCurrentPage(page)}>{page}</button>)}
                      <button type="button" aria-label="Trang sau" onClick={() => setCurrentPage(safePage + 1)} disabled={safePage >= pageCount}><ChevronRight size={16} /></button>
                    </nav>}
                  </div>
                  </>
                )}
              </div>
            </div>

            <div className="aw-admin-storage">
              <div>
                <Database size={18} />
                <span>
                  <strong>Được lưu cục bộ bằng SQLite</strong>
                  <small>
                    Các thay đổi danh mục được lưu bền vững và áp dụng lên dashboard công khai.
                  </small>
                </span>
              </div>
              <span className="aw-storage-status">
                <i /> Kết nối qua server
              </span>
            </div>
          </div>
        )}

        <footer className="aw-admin-footer">AirWatch · Dữ liệu công khai, thông tin rõ ràng.</footer>
      </section>
    </main>
  );
}


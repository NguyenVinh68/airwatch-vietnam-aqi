import { useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import { Activity, ArrowLeft, KeyRound, LogOut, Mail, MapPin, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/useAuth";
import { trpc } from "@/lib/trpc";

export default function AuthPage() {
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
  const auth = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const login = trpc.auth.login.useMutation({
    onSuccess: async user => {
      utils.auth.me.setData(undefined, user);
      toast.success(`Chào mừng trở lại, ${user.name}.`);
      setLocation("/");
    },
    onError: error => toast.error(error.message),
  });

  const register = trpc.auth.register.useMutation({
    onSuccess: async result => {
      utils.auth.me.setData(undefined, result.user);
      toast.success(result.firstUser ? "Tài khoản quản trị đã sẵn sàng." : "Đã tạo tài khoản AirWatch.");
      setLocation(result.firstUser ? "/admin" : "/");
    },
    onError: error => toast.error(error.message),
  });

  const pending = login.isPending || register.isPending;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (mode === "register") {
      if (password !== confirmPassword) {
        toast.error("Hai mật khẩu chưa khớp.");
        return;
      }
      register.mutate({ name, email, password });
    } else {
      login.mutate({ email, password });
    }
  };

  return (
    <main className="aw-auth-page">
      <div className={`aw-auth-layout is-${mode}`}>
        {mode === "login" && <aside className="aw-auth-story">
          <Link href="/" className="aw-logo aw-auth-logo">
            <span className="aw-brand-mark" aria-hidden="true">
              <svg viewBox="0 0 32 32" focusable="false">
                <path d="M7 19.5c2.4-4.5 6.5-7.2 12.3-7.2 2.4 0 4.3.5 5.7 1.5" />
                <path d="M5 23.5c3.2 1.6 6.5 2.4 9.9 2.4 5.7 0 9.6-2.1 12.1-6.3" />
                <path d="M12.1 13.1c.8-2.4 2.3-4.4 4.4-6.1" />
                <circle cx="22.8" cy="8.5" r="2" />
              </svg>
            </span>
            <span>airwatch<small>URBAN AIR OBSERVATORY</small></span>
          </Link>
          <div className="aw-auth-story-copy">
            <span className="aw-auth-story-label"><Activity size={14} /> DỮ LIỆU KHÔNG KHÍ THEO TỪNG GIỜ</span>
            <h2>Nhìn rõ bầu trời nơi bạn sống.</h2>
            <p>Theo dõi AQI, bụi mịn và diễn biến không khí tại các điểm nổi bật trên khắp Việt Nam.</p>
          </div>
          <div className="aw-auth-story-chart" aria-hidden="true">
            <span /><span /><span /><span /><span /><span /><span /><span /><span /><span /><span /><span />
            <i />
          </div>
          <div className="aw-auth-story-meta">
            <span><MapPin size={15} /> 34 tỉnh/thành tham khảo</span>
            <span>Ước tính mô hình · cập nhật định kỳ</span>
          </div>
        </aside>}

        <section className={`aw-auth-card is-${mode}`}>
          {mode === "login" ? <Link href="/" className="aw-auth-back"><ArrowLeft size={16} /> Về dashboard</Link> : (
            <header className="aw-register-header">
              <Link href="/" className="aw-register-back"><ArrowLeft size={16} /> Về dashboard</Link>
              <div className="aw-register-intro">
                <span className="aw-register-kicker"><Activity size={15} /> KHỞI TẠO KHÔNG GIAN THEO DÕI</span>
                <h1>Tạo tài khoản AirWatch</h1>
                <p>Lưu những khu vực bạn quan tâm và xem chất lượng không khí theo giờ.</p>
              </div>
              <div className="aw-register-progress">
                <span className="aw-register-progress-number">01</span>
                <span className="aw-register-progress-copy"><b>Hồ sơ cá nhân</b><small>Thông tin tài khoản của bạn</small></span>
                <span className="aw-register-progress-track"><i /></span>
                <span className="aw-register-progress-count">01 <small>/ 01</small></span>
              </div>
            </header>
          )}
          {auth.user && !login.isPending && !register.isPending ? (
            <div className="aw-auth-form-body aw-auth-signed-in">
              <span className="aw-auth-eyebrow">ĐÃ ĐĂNG NHẬP</span>
              <h1>Xin chào, {auth.user.name}</h1>
              <p className="aw-auth-lede">
                Bạn đang dùng tài khoản <strong>{auth.user.email}</strong> với quyền{" "}
                {auth.user.role === "admin" ? "quản trị" : "xem dashboard"}.
              </p>
              <div className="aw-auth-signed-actions">
                <Link href={auth.user.role === "admin" ? "/admin" : "/"} className="aw-auth-submit">
                  {auth.user.role === "admin" ? "Mở trang quản trị" : "Về dashboard"}
                </Link>
                <button type="button" className="aw-secondary-button" onClick={() => void auth.logout().catch(error => toast.error(error.message))}>
                  <LogOut size={15} /> Đăng xuất để đổi tài khoản
                </button>
              </div>
            </div>
          ) : (
          <div className="aw-auth-form-body" key={mode}>
            {mode === "login" && <>
              <span className="aw-auth-eyebrow">TÀI KHOẢN AIRWATCH</span>
              <h1>Chào mừng trở lại</h1>
              <p className="aw-auth-lede">Đăng nhập để quản lý khu vực theo dõi và lưu thiết lập của bạn.</p>
            </>}

            <form className={`aw-auth-form ${mode === "register" ? "is-register" : ""}`} onSubmit={submit}>
              {mode === "register" && (
                <label className="aw-register-field">
                  <span>Họ và tên</span>
                  <div className="aw-auth-input"><UserRound size={17} /><input autoComplete="name" placeholder="Tên hiển thị" value={name} onChange={event => setName(event.target.value)} minLength={2} maxLength={80} required /></div>
                </label>
              )}
              <label className={mode === "register" ? "aw-register-field" : undefined}>
                <span>Email</span>
                <div className="aw-auth-input"><Mail size={17} /><input type="email" autoComplete="email" placeholder="ban@email.com" value={email} onChange={event => setEmail(event.target.value)} maxLength={254} required /></div>
              </label>
              <label className={mode === "register" ? "aw-register-field" : undefined}>
                <span>Mật khẩu</span>
                <div className="aw-auth-input"><KeyRound size={17} /><input type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder="Tối thiểu 8 ký tự" value={password} onChange={event => setPassword(event.target.value)} minLength={8} maxLength={128} required /></div>
                {mode === "register" && <small>Tối thiểu 8 ký tự.</small>}
              </label>
              {mode === "register" && (
                <label className="aw-register-field">
                  <span>Nhập lại mật khẩu</span>
                  <div className="aw-auth-input"><KeyRound size={17} /><input type="password" autoComplete="new-password" placeholder="Nhập lại mật khẩu" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} minLength={8} maxLength={128} required /></div>
                </label>
              )}
              <button className="aw-auth-submit" type="submit" disabled={pending}>
                {pending ? "Đang xử lý…" : mode === "login" ? "Đăng nhập" : "Tạo tài khoản"}
              </button>
            </form>

            <div className="aw-auth-toggle">
              {mode === "login" ? "Chưa có tài khoản?" : "Đã có tài khoản?"}{" "}
              <button type="button" onClick={() => setMode(mode === "login" ? "register" : "login")}>
                {mode === "login" ? "Đăng ký" : "Đăng nhập"}
              </button>
            </div>
          </div>
          )}
        </section>
      </div>
    </main>
  );
}

import { useState, type FormEvent } from "react";
import { Link, useLocation } from "wouter";
import { Activity, ArrowLeft, KeyRound, Mail, MapPin, UserRound } from "lucide-react";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";

export default function AuthPage() {
  const [, setLocation] = useLocation();
  const utils = trpc.useUtils();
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
              <div className="aw-register-progre
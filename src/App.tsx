import React, { useState, useEffect } from "react";
import { 
  Users, 
  UserCheck, 
  LayoutDashboard, 
  LogOut, 
  QrCode, 
  CheckCircle2, 
  XCircle, 
  Clock, 
  AlertTriangle,
  ChevronRight,
  User,
  Plus,
  Trash2,
  Edit2,
  Save,
  X,
  PieChart as PieIcon,
  BarChart as BarIcon,
  ArrowLeft,
  Eye,
  EyeOff
} from "lucide-react";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell,
  Legend
} from "recharts";
import { motion, AnimatePresence } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

import { 
  collection, 
  getDocs, 
  doc, 
  getDoc, 
  setDoc, 
  updateDoc, 
  addDoc, 
  deleteDoc, 
  query, 
  where, 
  increment, 
  runTransaction,
  serverTimestamp
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "./lib/firebase";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type Role = "student" | "teacher" | "admin";

interface Club {
  id: string;
  name: string;
  teacher_name: string;
  description: string;
  quota: number;
  current_count: number;
}

interface Student {
  student_id: string;
  name: string;
  club_id: string | null;
  club_name?: string;
  grade_level?: string;
  class_room?: string;
  class_number?: number;
  gender?: string;
}

const ROLE_LABELS: Record<Role, string> = {
  student: "นักเรียน",
  teacher: "ครูที่ปรึกษา",
  admin: "ฝ่ายวิชาการ"
};

const STATUS_LABELS: Record<string, string> = {
  Present: "มาเรียน",
  Late: "สาย",
  Sick: "ลาป่วย",
  Absent: "ขาดเรียน"
};

export default function App() {
  const [role, setRole] = useState<Role | null>(null);
  const [user, setUser] = useState<any>(null);
  const [clubs, setClubs] = useState<Club[]>([]);
  const [isRegistering, setIsRegistering] = useState(false);
  const [selectedClub, setSelectedClub] = useState<Club | null>(null);
  const [message, setMessage] = useState<{ type: "success" | "error", text: string } | null>(null);
  const [confirmConfig, setConfirmConfig] = useState<{ title: string, message: string, onConfirm: () => void, type?: "danger" | "info" } | null>(null);

  useEffect(() => {
    fetchClubs();
  }, []);

  const fetchClubs = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, "clubs"));
      const clubsData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as unknown as Club));
      
      if (clubsData.length === 0) {
        // Seed initial data if empty (only for demo/first run)
        await seedInitialData();
        fetchClubs();
        return;
      }
      
      setClubs(clubsData);
    } catch (e) {
      console.error("Failed to fetch clubs", e);
    }
  };

  const seedInitialData = async () => {
    const initialClubs = [
      { name: "ชุมนุมหุ่นยนต์ (Robotics)", teacher_name: "ครูสมชาย", description: "เรียนรู้การสร้างและเขียนโปรแกรมควบคุมหุ่นยนต์เบื้องต้น", quota: 20, current_count: 0 },
      { name: "ชุมนุมเขียนโปรแกรม (Coding)", teacher_name: "ครูวิภา", description: "ฝึกทักษะการเขียนโปรแกรมด้วยภาษา Python และการพัฒนาเว็บ", quota: 25, current_count: 0 },
      { name: "ชุมนุมศิลปะ (Art)", teacher_name: "ครูมานี", description: "สร้างสรรค์ผลงานศิลปะหลากหลายรูปแบบ ทั้งวาดภาพและงานปั้น", quota: 15, current_count: 0 },
    ];
    
    for (const club of initialClubs) {
      await addDoc(collection(db, "clubs"), club);
    }

    // Seed initial users
    await setDoc(doc(db, "users", "admin"), { username: "admin", password: "admin123", role: "admin", name: "ฝ่ายวิชาการ" });
    await setDoc(doc(db, "users", "teacher1"), { username: "teacher1", password: "pass123", role: "teacher", name: "ครูสมชาย", club_id: "1" }); // Note: club_id will be different in Firestore
    
    setMessage({ type: "success", text: "ตั้งค่าข้อมูลเริ่มต้นสำเร็จ! บัญชี Admin: admin / admin123" });
  };

  const handleLogin = async (username: string, password: string, selectedRole: Role) => {
    try {
      setMessage(null);
      if (selectedRole === "student") {
        const studentDoc = await getDoc(doc(db, "students", username));
        if (studentDoc.exists() && studentDoc.data().password === password) {
          const studentData = { student_id: studentDoc.id, ...studentDoc.data() } as any;
          let clubName = "";
          if (studentData.club_id) {
            const clubDoc = await getDoc(doc(db, "clubs", studentData.club_id));
            clubName = clubDoc.exists() ? clubDoc.data().name : "";
          }
          setUser({ ...studentData, club_name: clubName });
          setRole(selectedRole);
        } else {
          setMessage({ type: "error", text: "รหัสประจำตัวหรือรหัสผ่านไม่ถูกต้อง" });
        }
      } else {
        const userDoc = await getDoc(doc(db, "users", username));
        if (userDoc.exists() && userDoc.data().password === password && userDoc.data().role === selectedRole) {
          setUser({ username: userDoc.id, ...userDoc.data() });
          setRole(selectedRole);
        } else {
          setMessage({ type: "error", text: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง" });
        }
      }
    } catch (e) {
      console.error("Login error", e);
      setMessage({ type: "error", text: "เกิดข้อผิดพลาดในการเชื่อมต่อ" });
    }
  };

  const handleRegister = async (studentData: any) => {
    if (!studentData.student_id || !studentData.name || !studentData.password || !studentData.class_room || !studentData.class_number) {
      setMessage({ type: "error", text: "กรุณากรอกข้อมูลให้ครบทุกช่อง" });
      return;
    }

    try {
      const studentRef = doc(db, "students", studentData.student_id);
      const studentDoc = await getDoc(studentRef);
      if (studentDoc.exists()) {
        setMessage({ type: "error", text: "รหัสนักเรียนนี้มีอยู่ในระบบแล้ว" });
        return;
      }
      await setDoc(studentRef, { ...studentData, club_id: null });
      setMessage({ type: "success", text: "สมัครสมาชิกสำเร็จ! กรุณาเข้าสู่ระบบ" });
      setIsRegistering(false);
    } catch (e: any) {
      console.error("Registration error:", e);
      const errorMsg = e.code === "permission-denied" 
        ? "คุณไม่มีสิทธิ์ในการบันทึกข้อมูล (Firestore Permission Denied)" 
        : `เกิดข้อผิดพลาด: ${e.message || "ไม่ทราบสาเหตุ"}`;
      setMessage({ type: "error", text: errorMsg });
    }
  };

  const enroll = async (clubId: string) => {
    setConfirmConfig({
      title: "ยืนยันการลงทะเบียน",
      message: "คุณต้องการยืนยันการลงทะเบียนชุมนุมนี้ใช่หรือไม่?",
      onConfirm: async () => {
        try {
          await runTransaction(db, async (transaction) => {
            const clubRef = doc(db, "clubs", clubId);
            const studentRef = doc(db, "students", user.student_id);
            
            const clubDoc = await transaction.get(clubRef);
            const studentDoc = await transaction.get(studentRef);
            
            if (!clubDoc.exists() || !studentDoc.exists()) throw new Error("ไม่พบข้อมูล");
            const studentData = studentDoc.data() as any;
            const clubData = clubDoc.data() as any;
            
            if (studentData.club_id) throw new Error("คุณลงทะเบียนชุมนุมไปแล้ว");
            if (clubData.current_count >= clubData.quota) throw new Error("ชุมนุมนี้เต็มแล้ว");
            
            transaction.update(studentRef, { club_id: clubId });
            transaction.update(clubRef, { current_count: increment(1) });
          });
          
          setMessage({ type: "success", text: "ลงทะเบียนชุมนุมสำเร็จ!" });
          handleLogin(user.student_id, user.password, "student");
          fetchClubs();
          setSelectedClub(null);
        } catch (error: any) {
          setMessage({ type: "error", text: error.message || "เกิดข้อผิดพลาด" });
        }
      }
    });
  };

  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen bg-[#F5F5F4] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-[32px] p-8 shadow-xl border border-[#141414]/5 text-center">
          <div className="w-20 h-20 bg-amber-100 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertTriangle size={40} className="text-amber-600" />
          </div>
          <h1 className="text-2xl font-bold mb-4">จำเป็นต้องตั้งค่า Firebase</h1>
          <p className="text-[#141414]/60 mb-6 leading-relaxed">
            กรุณากำหนดค่า Environment Variables เพื่อเชื่อมต่อกับ Firebase ของคุณ
          </p>
          
          <div className="text-left bg-blue-50 border border-blue-100 p-5 rounded-2xl mb-8">
            <h2 className="text-sm font-bold text-blue-800 mb-2 flex items-center gap-2">
              <LayoutDashboard size={16} /> วิธีการตั้งค่า:
            </h2>
            <ol className="text-sm text-blue-700 space-y-2 list-decimal list-inside">
              <li>มองหาเมนู <strong>Settings</strong> (ไอคอนรูปเฟือง ⚙️) ที่แถบด้านข้างของ AI Studio</li>
              <li>เลือกหัวข้อ <strong>Environment Variables</strong> หรือ <strong>Secrets</strong></li>
              <li>เพิ่มตัวแปรตามรายการด้านล่างนี้:</li>
            </ol>
          </div>

          <div className="space-y-2 text-left bg-[#F5F5F4] p-4 rounded-2xl text-[10px] font-mono mb-8 opacity-70">
            <p>VITE_FIREBASE_API_KEY</p>
            <p>VITE_FIREBASE_PROJECT_ID</p>
            <p>VITE_FIREBASE_AUTH_DOMAIN</p>
            <p>VITE_FIREBASE_STORAGE_BUCKET</p>
            <p>VITE_FIREBASE_MESSAGING_SENDER_ID</p>
            <p>VITE_FIREBASE_APP_ID</p>
          </div>
          
          <p className="text-sm text-[#141414]/40 italic">
            * เมื่อบันทึกค่าแล้ว แอปพลิเคชันจะรีโหลดเพื่อเริ่มทำงานใหม่
          </p>
        </div>
      </div>
    );
  }

  if (!role) {
    return (
      <div className="min-h-screen bg-[#E4E3E0] flex items-center justify-center p-6">
        <AnimatePresence mode="wait">
          {isRegistering ? (
            <Register 
              key="register" 
              onRegister={handleRegister} 
              onBack={() => { setIsRegistering(false); setMessage(null); }} 
              error={message?.type === "error" ? message.text : undefined}
            />
          ) : (
            <div className="flex flex-col gap-4">
              <Login 
                key="login" 
                onLogin={handleLogin} 
                onGoToRegister={() => { setIsRegistering(true); setMessage(null); }} 
                message={message} 
              />
              <button 
                onClick={seedInitialData}
                className="text-[10px] font-bold uppercase tracking-widest text-[#141414]/20 hover:text-[#141414]/50 transition-colors"
              >
                ตั้งค่าข้อมูลเริ่มต้น (Setup Initial Data)
              </button>
            </div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F5F4] text-[#141414] font-sans">
      <nav className="bg-white border-b border-[#141414]/10 px-6 py-4 flex justify-between items-center sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-[#141414] rounded-lg flex items-center justify-center text-white font-bold">S</div>
          <span className="font-bold text-xl tracking-tight">SCMS</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right hidden sm:block">
            <p className="text-sm font-semibold">{user?.name || user?.student_id}</p>
            <p className="text-xs text-[#141414]/50 uppercase tracking-widest font-bold">{ROLE_LABELS[role]}</p>
          </div>
          <button 
            onClick={() => { setRole(null); setUser(null); setMessage(null); }}
            className="p-2 hover:bg-[#141414]/5 rounded-full transition-colors"
          >
            <LogOut size={20} />
          </button>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto p-6">
        <AnimatePresence mode="wait">
          {role === "student" && <StudentView user={user} clubs={clubs} onEnroll={enroll} onViewDetails={setSelectedClub} />}
          {role === "teacher" && <TeacherView user={user} setMessage={setMessage} setConfirmConfig={setConfirmConfig} />}
          {role === "admin" && <AdminView user={user} setMessage={setMessage} setConfirmConfig={setConfirmConfig} />}
        </AnimatePresence>
      </main>

      {/* Club Details Modal */}
      <AnimatePresence>
        {selectedClub && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedClub(null)}
              className="absolute inset-0 bg-[#141414]/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-lg rounded-[32px] p-8 shadow-2xl border border-[#141414]/5 relative z-10"
            >
              <button 
                onClick={() => setSelectedClub(null)}
                className="absolute top-6 right-6 p-2 hover:bg-[#141414]/5 rounded-full transition-colors"
              >
                <X size={24} />
              </button>

              <div className="w-16 h-16 bg-[#F5F5F4] rounded-2xl flex items-center justify-center mb-6">
                <Users size={32} className="text-[#141414]/60" />
              </div>

              <h2 className="text-3xl font-bold mb-2">{selectedClub.name}</h2>
              <p className="text-[#141414]/50 mb-6 flex items-center gap-2">
                <User size={18} /> {selectedClub.teacher_name}
              </p>

              <div className="space-y-6">
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-widest text-[#141414]/40 mb-2">รายละเอียดชุมนุม</h4>
                  <p className="text-[#141414]/80 leading-relaxed">
                    {selectedClub.description || "ไม่มีข้อมูลรายละเอียดเพิ่มเติมสำหรับชุมนุมนี้"}
                  </p>
                </div>

                <div className="bg-[#F5F5F4] p-4 rounded-2xl flex justify-between items-center">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-[#141414]/40">จำนวนสมาชิกปัจจุบัน</p>
                    <p className="text-xl font-bold">{selectedClub.current_count} / {selectedClub.quota} คน</p>
                  </div>
                  <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center">
                    <Users size={20} className="text-[#141414]/40" />
                  </div>
                </div>

                {role === "student" && !user.club_id && (
                  <button 
                    onClick={() => enroll(selectedClub.id)}
                    disabled={selectedClub.current_count >= selectedClub.quota}
                    className="w-full bg-[#141414] text-white py-4 rounded-2xl font-bold text-lg hover:bg-[#141414]/90 transition-all shadow-lg disabled:opacity-20"
                  >
                    {selectedClub.current_count >= selectedClub.quota ? "ชุมนุมเต็มแล้ว" : "ลงทะเบียนชุมนุมนี้"}
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Custom Confirmation Modal */}
      <AnimatePresence>
        {confirmConfig && (
          <div className="fixed inset-0 z-[300] flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmConfig(null)}
              className="absolute inset-0 bg-[#141414]/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="bg-white w-full max-w-sm rounded-[32px] p-8 shadow-2xl border border-[#141414]/5 relative z-10 text-center"
            >
              <div className={cn(
                "w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6",
                confirmConfig.type === "danger" ? "bg-rose-100 text-rose-600" : "bg-blue-100 text-blue-600"
              )}>
                {confirmConfig.type === "danger" ? <Trash2 size={32} /> : <AlertTriangle size={32} />}
              </div>
              <h3 className="text-2xl font-bold mb-2">{confirmConfig.title}</h3>
              <p className="text-[#141414]/50 mb-8">{confirmConfig.message}</p>
              <div className="grid grid-cols-2 gap-3">
                <button 
                  onClick={() => setConfirmConfig(null)}
                  className="py-3 rounded-xl font-bold bg-[#F5F5F4] text-[#141414] hover:bg-[#141414]/5 transition-all"
                >
                  ยกเลิก
                </button>
                <button 
                  onClick={() => { confirmConfig.onConfirm(); setConfirmConfig(null); }}
                  className={cn(
                    "py-3 rounded-xl font-bold text-white transition-all",
                    confirmConfig.type === "danger" ? "bg-rose-500 hover:bg-rose-600" : "bg-[#141414] hover:bg-[#141414]/90"
                  )}
                >
                  ยืนยัน
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {message && (
        <div className={cn(
          "fixed bottom-6 right-6 px-6 py-3 rounded-xl shadow-lg flex items-center gap-3 animate-in fade-in slide-in-from-bottom-4 z-[100]",
          message.type === "success" ? "bg-emerald-500 text-white" : "bg-rose-500 text-white"
        )}>
          {message.type === "success" ? <CheckCircle2 size={20} /> : <AlertTriangle size={20} />}
          <span className="font-medium">{message.text}</span>
          <button onClick={() => setMessage(null)} className="ml-2 opacity-70 hover:opacity-100">×</button>
        </div>
      )}
    </div>
  );
}

function Login({ onLogin, onGoToRegister, message }: { onLogin: (u: string, p: string, r: Role) => void, onGoToRegister: () => void, message?: { type: string, text: string } | null, key?: string }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>("student");
  const [showPassword, setShowPassword] = useState(false);

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="bg-white w-full max-w-md rounded-[32px] p-10 shadow-2xl border border-[#141414]/5"
    >
      <div className="text-center mb-10">
        <div className="w-16 h-16 bg-[#141414] rounded-2xl flex items-center justify-center text-white font-bold text-2xl mx-auto mb-4">S</div>
        <h1 className="text-3xl font-bold tracking-tight mb-2">เข้าสู่ระบบ</h1>
        <p className="text-[#141414]/50">ระบบบริหารจัดการกิจกรรมชุมนุม</p>
      </div>

      <div className="space-y-6">
        <div>
          <label className="block text-xs font-bold uppercase tracking-widest text-[#141414]/50 mb-2">บทบาทผู้ใช้งาน</label>
          <div className="grid grid-cols-3 gap-2">
            {(["student", "teacher", "admin"] as Role[]).map((r) => (
              <button
                key={r}
                onClick={() => {
                  setRole(r);
                  setUsername("");
                  setPassword("");
                }}
                className={cn(
                  "py-3 rounded-xl text-sm font-semibold transition-all border",
                  role === r ? "bg-[#141414] text-white border-[#141414]" : "bg-white text-[#141414] border-[#141414]/10 hover:border-[#141414]/30"
                )}
              >
                {ROLE_LABELS[r]}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-widest text-[#141414]/50 mb-2">
            {role === "student" ? "รหัสประจำตัวนักเรียน" : "ชื่อผู้ใช้"}
          </label>
          <input 
            type="text" 
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#141414]/20 transition-all font-mono"
            placeholder={role === "student" ? "S001" : "Username"}
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-widest text-[#141414]/50 mb-2">รหัสผ่าน</label>
          <div className="relative">
            <input 
              type={showPassword ? "text" : "password"} 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#141414]/20 transition-all font-mono"
              placeholder="••••••••"
            />
            <button 
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#141414]/30 hover:text-[#141414] transition-colors"
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>
        </div>

        {message && (
          <p className={cn(
            "text-sm font-medium flex items-center gap-2",
            message.type === "success" ? "text-emerald-600" : "text-rose-500"
          )}>
            {message.type === "success" ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />} 
            {message.text}
          </p>
        )}

        <button 
          onClick={() => onLogin(username, password, role)}
          className="w-full bg-[#141414] text-white py-4 rounded-2xl font-bold text-lg hover:bg-[#141414]/90 transition-all shadow-lg"
        >
          เข้าสู่ระบบ
        </button>

        {role === "student" && (
          <button 
            onClick={onGoToRegister}
            className="w-full text-sm font-bold text-[#141414]/60 hover:text-[#141414] transition-colors"
          >
            ยังไม่มีบัญชี? สมัครสมาชิกที่นี่
          </button>
        )}
      </div>
    </motion.div>
  );
}

function Register({ onRegister, onBack, error }: { onRegister: (d: any) => void, onBack: () => void, error?: string, key?: string }) {
  const [formData, setFormData] = useState({
    student_id: "",
    prefix: "เด็กชาย",
    name: "",
    password: "",
    grade_level: "Junior",
    class_room: "",
    class_number: "",
    gender: "Male"
  });

  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setLocalError(null);
    if (parseInt(formData.class_number) <= 0) {
      setLocalError("เลขที่ต้องมากกว่า 0");
      return;
    }
    setLoading(true);
    const fullData = {
      ...formData,
      name: `${formData.prefix}${formData.name}`
    };
    await onRegister(fullData);
    setLoading(false);
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="bg-white w-full max-w-lg rounded-[32px] p-10 shadow-2xl border border-[#141414]/5"
    >
      <button onClick={onBack} className="mb-6 flex items-center gap-2 text-sm font-bold text-[#141414]/50 hover:text-[#141414] transition-colors">
        <ArrowLeft size={16} /> กลับหน้าเข้าสู่ระบบ
      </button>

      <h1 className="text-3xl font-bold tracking-tight mb-6">สมัครสมาชิกนักเรียน</h1>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="col-span-2 grid grid-cols-4 gap-2">
          <div className="col-span-1">
            <label className="block text-xs font-bold uppercase tracking-widest text-[#141414]/50 mb-2">คำนำหน้า</label>
            <select 
              value={formData.prefix} 
              onChange={e => setFormData({...formData, prefix: e.target.value})} 
              className="w-full bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-2 py-3 text-sm"
            >
              <option value="เด็กชาย">เด็กชาย</option>
              <option value="เด็กหญิง">เด็กหญิง</option>
              <option value="นาย">นาย</option>
              <option value="นางสาว">นางสาว</option>
            </select>
          </div>
          <div className="col-span-3">
            <label className="block text-xs font-bold uppercase tracking-widest text-[#141414]/50 mb-2">ชื่อ-นามสกุล</label>
            <input type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className="w-full bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3" placeholder="สมชาย ใจดี" />
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-widest text-[#141414]/50 mb-2">รหัสประจำตัวนักเรียน</label>
          <input type="text" value={formData.student_id} onChange={e => setFormData({...formData, student_id: e.target.value})} className="w-full bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3" placeholder="S001" />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-widest text-[#141414]/50 mb-2">รหัสผ่าน</label>
          <div className="relative">
            <input 
              type={showPassword ? "text" : "password"} 
              value={formData.password} 
              onChange={e => setFormData({...formData, password: e.target.value})} 
              className="w-full bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3 pr-10" 
              placeholder="••••••••" 
            />
            <button 
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#141414]/30 hover:text-[#141414]"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-widest text-[#141414]/50 mb-2">ระดับชั้น</label>
          <select value={formData.grade_level} onChange={e => setFormData({...formData, grade_level: e.target.value})} className="w-full bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3">
            <option value="Junior">มัธยมต้น</option>
            <option value="Senior">มัธยมปลาย</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-widest text-[#141414]/50 mb-2">ห้อง (เช่น 1/1)</label>
          <input type="text" value={formData.class_room} onChange={e => setFormData({...formData, class_room: e.target.value})} className="w-full bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3" placeholder="1/1" />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-widest text-[#141414]/50 mb-2">เลขที่</label>
          <input type="number" value={formData.class_number} onChange={e => setFormData({...formData, class_number: e.target.value})} className="w-full bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3" placeholder="1" min="1" />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase tracking-widest text-[#141414]/50 mb-2">เพศ</label>
          <select value={formData.gender} onChange={e => setFormData({...formData, gender: e.target.value})} className="w-full bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3">
            <option value="Male">ชาย</option>
            <option value="Female">หญิง</option>
          </select>
        </div>
      </div>

      {(error || localError) && <p className="text-rose-500 text-sm font-medium flex items-center gap-2 mb-6"><AlertTriangle size={16} /> {error || localError}</p>}

      <button 
        onClick={handleSubmit}
        disabled={loading}
        className={cn(
          "w-full bg-[#141414] text-white py-4 rounded-2xl font-bold text-lg hover:bg-[#141414]/90 transition-all shadow-lg flex items-center justify-center gap-2",
          loading && "opacity-70 cursor-not-allowed"
        )}
      >
        {loading ? (
          <>
            <Clock className="animate-spin" size={20} />
            กำลังดำเนินการ...
          </>
        ) : (
          "ยืนยันการสมัครสมาชิก"
        )}
      </button>
    </motion.div>
  );
}

function StudentView({ user, clubs, onEnroll, onViewDetails }: { user: Student, clubs: Club[], onEnroll: (id: string) => void, onViewDetails: (club: Club) => void }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className={cn("p-6 rounded-[32px] transition-all", user.club_id ? "bg-emerald-50 border border-emerald-100" : "")}>
          <h2 className="text-4xl font-bold tracking-tight">สวัสดี, {user.name}</h2>
          <p className={cn("text-lg", user.club_name ? "text-emerald-600 font-bold" : "text-[#141414]/50")}>
            {user.club_name ? `คุณเป็นสมาชิกของ: ${user.club_name}` : "คุณยังไม่ได้ลงทะเบียนชุมนุม"}
          </p>
          <p className="text-sm text-[#141414]/40 mt-1">ชั้น {user.grade_level === 'Junior' ? 'ม.ต้น' : 'ม.ปลาย'} ห้อง {user.class_room} เลขที่ {user.class_number}</p>
        </div>
        {!user.club_id && (
          <div className="bg-amber-100 text-amber-800 px-4 py-2 rounded-lg flex items-center gap-2 text-sm font-medium">
            <AlertTriangle size={18} /> กรุณาเลือกชุมนุมสำหรับภาคเรียนนี้
          </div>
        )}
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {clubs.map((club) => (
          <div key={club.id} className={cn("bg-white rounded-[24px] p-6 border border-[#141414]/5 shadow-sm transition-all hover:shadow-md flex flex-col", user.club_id === club.id && "ring-2 ring-[#141414]")}>
            <div className="flex justify-between items-start mb-4">
              <div className="w-12 h-12 bg-[#F5F5F4] rounded-xl flex items-center justify-center"><Users size={24} className="text-[#141414]/60" /></div>
              <span className={cn("px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest", club.current_count >= club.quota ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700")}>
                {club.current_count >= club.quota ? "เต็มแล้ว" : "ว่าง"}
              </span>
            </div>
            <h3 className="text-xl font-bold mb-1">{club.name}</h3>
            <p className="text-sm text-[#141414]/50 mb-4 flex items-center gap-1"><User size={14} /> {club.teacher_name}</p>
            
            <div className="mt-auto space-y-4">
              <div className="flex justify-between text-xs font-bold uppercase tracking-widest text-[#141414]/40"><span>จำนวนที่รับ</span><span>{club.current_count} / {club.quota}</span></div>
              <div className="h-2 bg-[#F5F5F4] rounded-full overflow-hidden">
                <div className="h-full bg-[#141414] transition-all duration-500" style={{ width: `${(club.current_count / club.quota) * 100}%` }} />
              </div>
              
              <div className="grid grid-cols-2 gap-2">
                <button 
                  onClick={() => onViewDetails(club)}
                  className="py-3 rounded-xl font-bold bg-[#F5F5F4] text-[#141414] hover:bg-[#141414]/5 transition-all text-sm"
                >
                  ดูรายละเอียด
                </button>
                {!user.club_id ? (
                  <button onClick={() => onEnroll(club.id)} disabled={club.current_count >= club.quota} className="py-3 rounded-xl font-bold bg-[#141414] text-white disabled:opacity-20 transition-all text-sm">ลงทะเบียน</button>
                ) : (
                  <div className={cn(
                    "flex items-center justify-center text-xs font-bold italic px-3 py-1 rounded-full transition-all",
                    user.club_id === club.id ? "bg-emerald-100 text-emerald-700" : "text-[#141414]/30"
                  )}>
                    {user.club_id === club.id ? "ชุมนุมของคุณ" : "ลงทะเบียนแล้ว"}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

function TeacherView({ user, setMessage, setConfirmConfig }: { user: any, setMessage: (m: any) => void, setConfirmConfig: (c: any) => void }) {
  const [students, setStudents] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [attendance, setAttendance] = useState<Record<string, string>>({});
  const [view, setView] = useState<"attendance" | "report" | "settings">("attendance");
  const [isMounted, setIsMounted] = useState(false);
  const [club, setClub] = useState<any>(null);
  const [editData, setEditData] = useState({ description: "", quota: 0 });

  useEffect(() => {
    setIsMounted(true);
    if (user.club_id) {
      const fetchTeacherData = async () => {
        const q = query(collection(db, "students"), where("club_id", "==", user.club_id));
        const querySnapshot = await getDocs(q);
        const studentsData = querySnapshot.docs.map(doc => ({ student_id: doc.id, ...doc.data() }));
        setStudents(studentsData);

        // Fetch club details
        const clubDoc = await getDoc(doc(db, "clubs", user.club_id));
        if (clubDoc.exists()) {
          const c = clubDoc.data();
          setClub({ id: clubDoc.id, ...c });
          setEditData({ description: c.description || "", quota: c.quota || 0 });
        }

        // Calculate stats
        const male_count = studentsData.filter((s: any) => s.gender === 'Male').length;
        const female_count = studentsData.filter((s: any) => s.gender === 'Female').length;
        const junior_count = studentsData.filter((s: any) => s.grade_level === 'Junior').length;
        const senior_count = studentsData.filter((s: any) => s.grade_level === 'Senior').length;
        setStats({ male_count, female_count, junior_count, senior_count, total: studentsData.length });
      };
      fetchTeacherData();
    }
  }, [user.club_id]);

  const handleUpdateClub = async () => {
    try {
      await updateDoc(doc(db, "clubs", user.club_id), editData);
      setClub({ ...club, ...editData });
      setView("attendance");
      setMessage({ type: "success", text: "อัปเดตข้อมูลชุมนุมสำเร็จ" });
    } catch (e) {
      console.error("Failed to update club", e);
      setMessage({ type: "error", text: "เกิดข้อผิดพลาดในการอัปเดตข้อมูล" });
    }
  };

  const markAttendance = async (studentId: string, status: string) => {
    setAttendance(prev => ({ ...prev, [studentId]: status }));
    try {
      await addDoc(collection(db, "attendance"), {
        student_id: studentId,
        status,
        date: new Date().toISOString().split('T')[0],
        club_id: user.club_id,
        timestamp: serverTimestamp()
      });
    } catch (e) {
      console.error("Failed to mark attendance", e);
    }
  };

  const genderData = stats ? [
    { name: 'ชาย', value: stats.male_count },
    { name: 'หญิง', value: stats.female_count },
  ] : [];

  const levelData = stats ? [
    { name: 'ม.ต้น', value: stats.junior_count },
    { name: 'ม.ปลาย', value: stats.senior_count },
  ] : [];

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-4xl font-bold tracking-tight">
            <span className="bg-emerald-100 px-4 py-1 rounded-2xl text-emerald-900">ชุมนุมของคุณ</span>
          </h2>
          <p className="text-[#141414]/50 text-lg">จัดการและรายงานผลสมาชิกในชุมนุม</p>
        </div>
        <div className="flex gap-2 bg-white p-1 rounded-xl border border-[#141414]/10">
          <button onClick={() => setView("attendance")} className={cn("px-4 py-2 rounded-lg text-sm font-bold transition-all", view === "attendance" ? "bg-[#141414] text-white" : "text-[#141414]/50 hover:bg-[#141414]/5")}>เช็คชื่อ</button>
          <button onClick={() => setView("report")} className={cn("px-4 py-2 rounded-lg text-sm font-bold transition-all", view === "report" ? "bg-[#141414] text-white" : "text-[#141414]/50 hover:bg-[#141414]/5")}>รายงานผล</button>
          <button onClick={() => setView("settings")} className={cn("px-4 py-2 rounded-lg text-sm font-bold transition-all", view === "settings" ? "bg-[#141414] text-white" : "text-[#141414]/50 hover:bg-[#141414]/5")}>ตั้งค่าชุมนุม</button>
        </div>
      </header>

      {view === "attendance" ? (
        <div className="bg-white rounded-[32px] overflow-hidden border border-[#141414]/5 shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F5F5F4] border-bottom border-[#141414]/5">
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-[#141414]/40">รายชื่อนักเรียน</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-[#141414]/40">ชั้น/ห้อง</th>
                <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-[#141414]/40 text-center">สถานะการมาเรียน</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.student_id} className="border-b border-[#141414]/5 hover:bg-[#F5F5F4]/50 transition-colors">
                  <td className="px-6 py-4">
                    <p className="font-semibold">{student.name}</p>
                    <p className="text-xs text-[#141414]/40 font-mono">{student.student_id}</p>
                  </td>
                  <td className="px-6 py-4 text-sm font-medium">
                    {student.grade_level === 'Junior' ? 'ม.ต้น' : 'ม.ปลาย'} / {student.class_room}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex justify-center gap-2">
                      {["Present", "Late", "Sick", "Absent"].map((s) => (
                        <button key={s} onClick={() => markAttendance(student.student_id, s)} className={cn("p-2 rounded-lg transition-all border border-transparent flex flex-col items-center gap-1", attendance[student.student_id] === s ? "bg-[#141414] text-white" : "hover:bg-[#F5F5F4] text-[#141414]/20")}>
                          <span className="text-[10px] font-bold uppercase">{STATUS_LABELS[s]}</span>
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : view === "report" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div className="bg-white p-8 rounded-[32px] border border-[#141414]/5 shadow-sm min-w-0">
            <h3 className="text-xl font-bold mb-6 flex items-center gap-2"><PieIcon size={20} /> สัดส่วนเพศ</h3>
            <div className="h-[300px] w-full relative min-h-[300px]">
              {isMounted && (
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <PieChart>
                    <Pie data={genderData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value">
                      <Cell fill="#141414" /><Cell fill="#10B981" />
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
          <div className="bg-white p-8 rounded-[32px] border border-[#141414]/5 shadow-sm min-w-0">
            <h3 className="text-xl font-bold mb-6 flex items-center gap-2"><BarIcon size={20} /> ระดับชั้น</h3>
            <div className="h-[300px] w-full relative min-h-[300px]">
              {isMounted && (
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={levelData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#14141410" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} />
                    <YAxis axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#141414" radius={[4, 4, 0, 0]} barSize={60} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white p-8 rounded-[32px] border border-[#141414]/5 shadow-sm max-w-2xl mx-auto">
          <h3 className="text-2xl font-bold mb-6">ตั้งค่าข้อมูลชุมนุม</h3>
          <div className="space-y-6">
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-[#141414]/50 mb-2">รายละเอียดชุมนุม</label>
              <textarea 
                value={editData.description} 
                onChange={e => setEditData({...editData, description: e.target.value})} 
                className="w-full bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3 h-32 resize-none focus:outline-none focus:ring-2 focus:ring-[#141414]/20 transition-all"
                placeholder="อธิบายกิจกรรมและสิ่งที่นักเรียนจะได้เรียนรู้..."
              />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-widest text-[#141414]/50 mb-2">จำนวนที่รับสมัคร (คน)</label>
              <input 
                type="number" 
                value={editData.quota} 
                onChange={e => setEditData({...editData, quota: parseInt(e.target.value) || 0})} 
                className="w-full bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-[#141414]/20 transition-all"
                min="1"
              />
              <p className="text-[10px] text-[#141414]/40 mt-2 italic">* จำนวนปัจจุบัน: {club?.current_count || 0} คน</p>
            </div>
            <button 
              onClick={handleUpdateClub}
              className="w-full bg-[#141414] text-white py-4 rounded-2xl font-bold text-lg hover:bg-[#141414]/90 transition-all shadow-lg"
            >
              บันทึกการเปลี่ยนแปลง
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}

function AdminView({ user, setMessage, setConfirmConfig }: { user: any, setMessage: (m: any) => void, setConfirmConfig: (c: any) => void }) {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [editingClub, setEditingClub] = useState<any>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [newClub, setNewClub] = useState({ name: "", teacher_name: "", description: "", quota: 20 });

  const [view, setView] = useState<"clubs" | "users">("clubs");
  const [users, setUsers] = useState<any[]>([]);
  const [isAddingUser, setIsAddingUser] = useState(false);
  const [newUser, setNewUser] = useState({ username: "", password: "", name: "", role: "teacher", club_id: "" });
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
    fetchAdminData();
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, "users"));
      setUsers(querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    } catch (e) {
      console.error("Failed to fetch users", e);
    }
  };

  const addUser = async () => {
    try {
      await setDoc(doc(db, "users", newUser.username), newUser);
      setIsAddingUser(false);
      setNewUser({ username: "", password: "", name: "", role: "teacher", club_id: "" });
      fetchUsers();
      setMessage({ type: "success", text: "เพิ่มผู้ใช้สำเร็จ" });
    } catch (e) {
      console.error("Failed to add user", e);
      setMessage({ type: "error", text: "เกิดข้อผิดพลาดในการเพิ่มผู้ใช้" });
    }
  };

  const deleteUser = async (id: string) => {
    setConfirmConfig({
      title: "ยืนยันการลบผู้ใช้",
      message: "คุณต้องการยืนยันการลบบัญชีผู้ใช้นี้ใช่หรือไม่? การดำเนินการนี้ไม่สามารถย้อนกลับได้",
      type: "danger",
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, "users", id));
          fetchUsers();
          setMessage({ type: "success", text: "ลบบัญชีผู้ใช้สำเร็จ" });
        } catch (e) {
          console.error("Failed to delete user", e);
          setMessage({ type: "error", text: "เกิดข้อผิดพลาดในการลบผู้ใช้" });
        }
      }
    });
  };

  const fetchAdminData = async () => {
    try {
      const querySnapshot = await getDocs(collection(db, "clubs"));
      const clubsData = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as unknown as Club));
      setClubs(clubsData);

      // Fetch attendance for stats
      const attendanceSnapshot = await getDocs(collection(db, "attendance"));
      const attendanceData = attendanceSnapshot.docs.map(doc => doc.data());
      
      // Group attendance by status
      const attendanceStats = ["Present", "Late", "Sick", "Absent"].map(status => ({
        status,
        count: attendanceData.filter(a => a.status === status).length
      }));

      setStats({ clubStats: clubsData, attendanceStats });
    } catch (e) {
      console.error("Failed to fetch admin data", e);
    }
  };

  const saveClub = async (club: any) => {
    if (clubs.some(c => c.name === club.name && c.id !== club.id)) {
      setMessage({ type: "error", text: "ชื่อชุมนุมนี้มีอยู่แล้ว กรุณาใช้ชื่ออื่น" });
      return;
    }
    try {
      const { id, ...data } = club;
      await updateDoc(doc(db, "clubs", id), data);
      setEditingClub(null);
      fetchAdminData();
      setMessage({ type: "success", text: "บันทึกข้อมูลชุมนุมสำเร็จ" });
    } catch (e) {
      console.error("Failed to save club", e);
      setMessage({ type: "error", text: "เกิดข้อผิดพลาดในการบันทึกข้อมูล" });
    }
  };

  const addClub = async () => {
    if (clubs.some(c => c.name === newClub.name)) {
      setMessage({ type: "error", text: "ชื่อชุมนุมนี้มีอยู่แล้ว กรุณาใช้ชื่ออื่น" });
      return;
    }
    try {
      await addDoc(collection(db, "clubs"), { ...newClub, current_count: 0 });
      setIsAdding(false);
      setNewClub({ name: "", teacher_name: "", description: "", quota: 20 });
      fetchAdminData();
      setMessage({ type: "success", text: "เพิ่มชุมนุมสำเร็จ" });
    } catch (e) {
      console.error("Failed to add club", e);
      setMessage({ type: "error", text: "เกิดข้อผิดพลาดในการเพิ่มชุมนุม" });
    }
  };

  const deleteClub = async (id: string) => {
    setConfirmConfig({
      title: "ยืนยันการลบชุมนุม",
      message: "คุณต้องการยืนยันการลบชุมนุมนี้ใช่หรือไม่? ข้อมูลสมาชิกในชุมนุมจะได้รับผลกระทบ",
      type: "danger",
      onConfirm: async () => {
        try {
          await deleteDoc(doc(db, "clubs", id));
          fetchAdminData();
          setMessage({ type: "success", text: "ลบชุมนุมสำเร็จ" });
        } catch (e) {
          console.error("Failed to delete club", e);
          setMessage({ type: "error", text: "เกิดข้อผิดพลาดในการลบชุมนุม" });
        }
      }
    });
  };

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-4xl font-bold tracking-tight">{view === "clubs" ? "จัดการข้อมูลชุมนุม" : "จัดการบัญชีผู้ใช้"}</h2>
          <p className="text-[#141414]/50 text-lg">{view === "clubs" ? "เพิ่ม ลบ แก้ไข และดูภาพรวมทั้งโรงเรียน" : "จัดการบัญชีครูและฝ่ายวิชาการ"}</p>
        </div>
        <div className="flex gap-4">
          <div className="flex gap-2 bg-white p-1 rounded-xl border border-[#141414]/10">
            <button onClick={() => setView("clubs")} className={cn("px-4 py-2 rounded-lg text-sm font-bold transition-all", view === "clubs" ? "bg-[#141414] text-white" : "text-[#141414]/50 hover:bg-[#141414]/5")}>ชุมนุม</button>
            <button onClick={() => setView("users")} className={cn("px-4 py-2 rounded-lg text-sm font-bold transition-all", view === "users" ? "bg-[#141414] text-white" : "text-[#141414]/50 hover:bg-[#141414]/5")}>ผู้ใช้</button>
          </div>
          {view === "clubs" ? (
            <button onClick={() => setIsAdding(true)} className="flex items-center gap-2 bg-[#141414] text-white px-6 py-3 rounded-xl font-bold hover:bg-[#141414]/90 transition-all">
              <Plus size={20} /> เพิ่มชุมนุมใหม่
            </button>
          ) : (
            <button onClick={() => setIsAddingUser(true)} className="flex items-center gap-2 bg-[#141414] text-white px-6 py-3 rounded-xl font-bold hover:bg-[#141414]/90 transition-all">
              <Plus size={20} /> เพิ่มผู้ใช้ใหม่
            </button>
          )}
        </div>
      </header>

      {view === "clubs" ? (
        <>
          {isAdding && (
            <div className="bg-white p-8 rounded-[32px] border-2 border-[#141414] shadow-xl">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold">เพิ่มชุมนุมใหม่</h3>
                <button onClick={() => setIsAdding(false)}><X size={24} /></button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <input type="text" placeholder="ชื่อชุมนุม" value={newClub.name} onChange={e => setNewClub({...newClub, name: e.target.value})} className="bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3" />
                <input type="text" placeholder="ครูที่ปรึกษา" value={newClub.teacher_name} onChange={e => setNewClub({...newClub, teacher_name: e.target.value})} className="bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3" />
                <div className="md:col-span-2">
                  <textarea placeholder="รายละเอียดชุมนุม" value={newClub.description} onChange={e => setNewClub({...newClub, description: e.target.value})} className="w-full bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3 h-24 resize-none" />
                </div>
                <input type="number" placeholder="จำนวนที่รับ" value={newClub.quota} onChange={e => setNewClub({...newClub, quota: parseInt(e.target.value)})} className="bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3" />
              </div>
              <button onClick={addClub} className="w-full bg-[#141414] text-white py-3 rounded-xl font-bold">บันทึกข้อมูล</button>
            </div>
          )}

          <div className="bg-white rounded-[32px] overflow-hidden border border-[#141414]/5 shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F5F5F4] border-bottom border-[#141414]/5">
                  <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-[#141414]/40">ชื่อชุมนุม / รายละเอียด</th>
                  <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-[#141414]/40">ครูที่ปรึกษา</th>
                  <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-[#141414]/40">จำนวน (ปัจจุบัน/เต็ม)</th>
                  <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-[#141414]/40 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {clubs.map((club) => (
                  <tr key={club.id} className="border-b border-[#141414]/5 hover:bg-[#F5F5F4]/50 transition-colors">
                    <td className="px-6 py-4">
                      {editingClub?.id === club.id ? (
                        <div className="space-y-2">
                          <input type="text" value={editingClub.name} onChange={e => setEditingClub({...editingClub, name: e.target.value})} className="bg-[#F5F5F4] border border-[#141414]/10 rounded-lg px-2 py-1 w-full font-bold" />
                          <textarea value={editingClub.description} onChange={e => setEditingClub({...editingClub, description: e.target.value})} className="bg-[#F5F5F4] border border-[#141414]/10 rounded-lg px-2 py-1 w-full text-xs h-16 resize-none" />
                        </div>
                      ) : (
                        <div>
                          <p className="font-bold">{club.name}</p>
                          <p className="text-xs text-[#141414]/40 line-clamp-1">{club.description || "ไม่มีรายละเอียด"}</p>
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {editingClub?.id === club.id ? (
                        <input type="text" value={editingClub.teacher_name} onChange={e => setEditingClub({...editingClub, teacher_name: e.target.value})} className="bg-[#F5F5F4] border border-[#141414]/10 rounded-lg px-2 py-1 w-full" />
                      ) : club.teacher_name}
                    </td>
                    <td className="px-6 py-4">
                      {editingClub?.id === club.id ? (
                        <input type="number" value={editingClub.quota} onChange={e => setEditingClub({...editingClub, quota: parseInt(e.target.value)})} className="bg-[#F5F5F4] border border-[#141414]/10 rounded-lg px-2 py-1 w-20" />
                      ) : `${club.current_count} / ${club.quota}`}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        {editingClub?.id === club.id ? (
                          <>
                            <button onClick={() => saveClub(editingClub)} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg"><Save size={18} /></button>
                            <button onClick={() => setEditingClub(null)} className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg"><X size={18} /></button>
                          </>
                        ) : (
                          <>
                            <button onClick={() => setEditingClub(club)} className="p-2 text-[#141414]/40 hover:text-[#141414] hover:bg-[#141414]/5 rounded-lg"><Edit2 size={18} /></button>
                            <button onClick={() => deleteClub(club.id)} className="p-2 text-rose-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg"><Trash2 size={18} /></button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {stats && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="bg-white p-8 rounded-[32px] border border-[#141414]/5 shadow-sm min-w-0">
                <h3 className="text-xl font-bold mb-6 flex items-center gap-2"><LayoutDashboard size={20} /> ภาพรวมการลงทะเบียน</h3>
                <div className="h-[300px] w-full relative min-h-[300px]">
                  {isMounted && (
                    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                      <BarChart data={stats.clubStats}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#14141410" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10 }} />
                        <YAxis axisLine={false} tickLine={false} />
                        <Tooltip />
                        <Bar dataKey="current_count" fill="#141414" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
              <div className="bg-[#141414] text-white p-8 rounded-[32px] shadow-xl flex flex-col justify-center">
                <p className="text-white/50 text-xs font-bold uppercase tracking-widest mb-2">สรุปข้อมูลสำคัญ</p>
                <div className="space-y-6">
                  <div>
                    <p className="text-4xl font-bold">94.2%</p>
                    <p className="text-sm text-white/40">อัตราการมาเรียนเฉลี่ยทั้งโรงเรียน</p>
                  </div>
                  <div className="h-px bg-white/10" />
                  <div>
                    <p className="text-4xl font-bold">{clubs.length}</p>
                    <p className="text-sm text-white/40">จำนวนชุมนุมที่เปิดให้บริการ</p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-6">
          {isAddingUser && (
            <div className="bg-white p-8 rounded-[32px] border-2 border-[#141414] shadow-xl">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold">เพิ่มผู้ใช้ใหม่</h3>
                <button onClick={() => setIsAddingUser(false)}><X size={24} /></button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
                <input type="text" placeholder="Username" value={newUser.username} onChange={e => setNewUser({...newUser, username: e.target.value})} className="bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3" />
                <input type="password" placeholder="Password" value={newUser.password} onChange={e => setNewUser({...newUser, password: e.target.value})} className="bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3" />
                <input type="text" placeholder="ชื่อ-นามสกุล" value={newUser.name} onChange={e => setNewUser({...newUser, name: e.target.value})} className="bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3" />
                <select value={newUser.role} onChange={e => setNewUser({...newUser, role: e.target.value as any})} className="bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3">
                  <option value="teacher">ครูที่ปรึกษา</option>
                  <option value="admin">ฝ่ายวิชาการ</option>
                </select>
                {newUser.role === "teacher" && (
                  <select value={newUser.club_id} onChange={e => setNewUser({...newUser, club_id: e.target.value})} className="bg-[#F5F5F4] border border-[#141414]/10 rounded-xl px-4 py-3 md:col-span-2">
                    <option value="">เลือกชุมนุมที่ดูแล</option>
                    {clubs.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                )}
              </div>
              <button onClick={addUser} className="w-full bg-[#141414] text-white py-4 rounded-xl font-bold hover:bg-[#141414]/90 transition-all">บันทึกข้อมูลผู้ใช้</button>
            </div>
          )}

          <div className="bg-white rounded-[32px] overflow-hidden border border-[#141414]/5 shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F5F5F4] border-bottom border-[#141414]/5">
                  <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-[#141414]/40">Username</th>
                  <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-[#141414]/40">ชื่อ-นามสกุล</th>
                  <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-[#141414]/40">บทบาท</th>
                  <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-[#141414]/40">ชุมนุมที่ดูแล</th>
                  <th className="px-6 py-4 text-[10px] font-bold uppercase tracking-widest text-[#141414]/40 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-[#141414]/5 hover:bg-[#F5F5F4]/50 transition-colors">
                    <td className="px-6 py-4 font-mono text-sm">{u.username}</td>
                    <td className="px-6 py-4 font-semibold">{u.name}</td>
                    <td className="px-6 py-4">
                      <span className={cn("px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider", u.role === "admin" ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700")}>
                        {u.role === "admin" ? "ฝ่ายวิชาการ" : "ครูที่ปรึกษา"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-[#141414]/50">
                      {u.club_id ? clubs.find(c => c.id === u.club_id)?.name || "ไม่พบข้อมูลชุมนุม" : "-"}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button onClick={() => deleteUser(u.id)} className="p-2 hover:bg-rose-50 text-rose-500 rounded-lg transition-colors"><Trash2 size={18} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </motion.div>
  );
}

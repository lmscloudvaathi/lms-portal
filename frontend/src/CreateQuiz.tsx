import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import axios from "axios";
import {
  ArrowLeft,
  CheckCircle,
  ChevronDown,
  ClipboardList,
  Download,
  FileSpreadsheet,
  HelpCircle,
  Loader2,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import API_BASE_URL, { API_ORIGIN, resolveMediaUrl } from "./config";
import ThumbnailPicker from "./components/ThumbnailPicker";

type QuizQuestionType = "single" | "true_false" | "multi" | "matching";

type QuizOptionDraft = {
  label: string;
  is_correct: boolean;
  match_side?: "left" | "right" | null;
  match_key?: string | null;
};

type QuizQuestionDraft = {
  prompt: string;
  question_type: QuizQuestionType;
  points: number;
  options: QuizOptionDraft[];
  explanation?: string;
  justification?: string;
  justification_link?: string;
  source_module_id?: number | null;
  source_module_title?: string | null;
};

type BankQuiz = {
  id: number;
  title: string;
  description?: string | null;
  image_url?: string | null;
  pass_percent: number;
  duration?: number | null;
  max_attempts?: number | null;
  is_published: boolean;
  course_ids: number[];
  question_count: number;
  price?: number;
  module_id?: number | null;
  module_ids?: number[];
  module_title?: string | null;
  restrict_to_assigned?: boolean;
  questions?: Array<{
    id: number;
    prompt: string;
    question_type: QuizQuestionType;
    points: number;
    explanation?: string | null;
    justification?: string | null;
    justification_link?: string | null;
    source_module_id?: number | null;
    source_module_title?: string | null;
    options: Array<{
      id: number;
      label: string;
      is_correct?: boolean;
      match_side?: string | null;
      match_key?: string | null;
    }>;
  }>;
};

type CourseOpt = { id: number; title: string; is_published?: boolean };
type QuizModule = {
  id: number;
  title: string;
  description?: string | null;
  question_count?: number;
  questions?: BankQuiz["questions"];
};
type StudentOpt = { id: number; full_name?: string; email: string };
type ViewMode = "list" | "module" | "create" | "manage";

const emptyQuestion = (type: QuizQuestionType = "single"): QuizQuestionDraft => {
  if (type === "true_false") {
    return {
      prompt: "",
      question_type: "true_false",
      points: 1,
      explanation: "",
      justification: "",
      justification_link: "",
      options: [
        { label: "True", is_correct: true },
        { label: "False", is_correct: false },
      ],
    };
  }
  if (type === "matching") {
    return {
      prompt: "",
      question_type: "matching",
      points: 1,
      explanation: "",
      justification: "",
      justification_link: "",
      options: [
        { label: "", is_correct: false, match_side: "left", match_key: "p1" },
        { label: "", is_correct: false, match_side: "right", match_key: "p1" },
        { label: "", is_correct: false, match_side: "left", match_key: "p2" },
        { label: "", is_correct: false, match_side: "right", match_key: "p2" },
      ],
    };
  }
  return {
    prompt: "",
    question_type: type,
    points: 1,
    explanation: "",
    justification: "",
    justification_link: "",
    options: [
      { label: "", is_correct: true },
      { label: "", is_correct: false },
    ],
  };
};

const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

const quizModuleApiAvailable = async (): Promise<boolean> => {
  try {
    const res = await axios.get(`${API_ORIGIN}/openapi.json`, { timeout: 12000 });
    const paths = res.data?.paths;
    if (paths && typeof paths === "object") {
      return Object.prototype.hasOwnProperty.call(paths, "/api/v1/quiz-modules");
    }
  } catch {
    // Probe only if the API description cannot be read.
  }
  try {
    const res = await axios.get(`${API_BASE_URL}/quiz-modules`, {
      headers: authHeaders(),
      validateStatus: () => true,
    });
    return res.status !== 404 && res.status !== 405;
  } catch {
    return false;
  }
};

type MetaFieldsProps = {
  title: string;
  setTitle: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  imageUrl: string;
  setImageUrl: (v: string) => void;
  passPercent: string;
  setPassPercent: (v: string) => void;
  attemptsUnlimited: boolean;
  setAttemptsUnlimited: (v: boolean) => void;
  maxAttempts: string;
  setMaxAttempts: (v: string) => void;
  isPublished: boolean;
  setIsPublished: (v: boolean) => void;
  courseIds: number[];
  courses: CourseOpt[];
  toggleCourse: (id: number) => void;
  showPublishToggle?: boolean;
  showPricingFields?: boolean;
  price: string;
  setPrice: (v: string) => void;
  moduleId: string;
  setModuleId: (v: string) => void;
  modules: QuizModule[];
  restrictToAssigned: boolean;
  setRestrictToAssigned: (v: boolean) => void;
  moduleLocked?: boolean;
};

const MetaFields = ({
  title,
  setTitle,
  description,
  setDescription,
  imageUrl,
  setImageUrl,
  passPercent,
  setPassPercent,
  attemptsUnlimited,
  setAttemptsUnlimited,
  maxAttempts,
  setMaxAttempts,
  isPublished,
  setIsPublished,
  courseIds,
  courses,
  toggleCourse,
  showPublishToggle = false,
  showPricingFields = true,
  price,
  setPrice,
  restrictToAssigned,
  setRestrictToAssigned,
}: MetaFieldsProps) => (
  <div className="space-y-4">
    <div>
      <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">Title</label>
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#005EB8]"
        placeholder="e.g. Python Basics Checkpoint"
      />
    </div>
    <div>
      <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">
        Description / instructions
      </label>
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={3}
        className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#005EB8]"
        placeholder="Shown to students before they start the quiz..."
      />
    </div>
    <div>
      <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">Thumbnail</label>
      <ThumbnailPicker compact value={imageUrl} onChange={setImageUrl} />
    </div>
    {showPricingFields && (
      <>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">
              Price (optional, ₹)
            </label>
            <input
              type="number"
              min={0}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#005EB8]"
              placeholder="0 = free"
            />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={restrictToAssigned}
            onChange={(e) => setRestrictToAssigned(e.target.checked)}
          />
          Only assigned students can see this quiz
        </label>
      </>
    )}
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">Pass %</label>
        <input
          type="number"
          min={0}
          max={100}
          value={passPercent}
          onChange={(e) => setPassPercent(e.target.value)}
          className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#005EB8]"
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">
          Attempts per student
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <input
              type="radio"
              name="quiz-attempts"
              checked={attemptsUnlimited}
              onChange={() => setAttemptsUnlimited(true)}
            />
            Unlimited
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
            <input
              type="radio"
              name="quiz-attempts"
              checked={!attemptsUnlimited}
              onChange={() => setAttemptsUnlimited(false)}
            />
            Limited
          </label>
          {!attemptsUnlimited && (
            <input
              type="number"
              min={1}
              max={100}
              value={maxAttempts}
              onChange={(e) => setMaxAttempts(e.target.value)}
              className="w-24 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#005EB8]"
              placeholder="e.g. 3"
            />
          )}
        </div>
      </div>
    </div>
    {showPublishToggle && (
      <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
        <input type="checkbox" checked={isPublished} onChange={(e) => setIsPublished(e.target.checked)} />
        Published (visible to students)
      </label>
    )}
    <div>
      <label className="mb-2 block text-xs font-bold uppercase tracking-wide text-slate-500">
        Assign to courses (optional)
      </label>
      <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 p-3">
        {courses.length === 0 ? (
          <p className="text-sm text-slate-400">No courses available.</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {courses.map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={courseIds.includes(c.id)} onChange={() => toggleCourse(c.id)} />
                <span className="truncate">{c.title}</span>
              </label>
            ))}
          </div>
        )}
      </div>
    </div>
  </div>
);

const QuizToast = ({
  show,
  type,
  message,
}: {
  show: boolean;
  type: "success" | "error";
  message: string;
}) => {
  if (!show) return null;
  return createPortal(
    <div className="fixed right-5 top-20 z-[9999] flex max-w-sm items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-lg sm:top-24">
      {type === "success" ? (
        <CheckCircle className="shrink-0 text-[#87C232]" size={20} />
      ) : (
        <X className="shrink-0 text-red-500" size={20} />
      )}
      <p className="text-sm font-semibold text-slate-700">{message}</p>
    </div>,
    document.body,
  );
};

const QuizUploadOverlay = ({
  uploading,
  success,
  questionCount,
  onCloseSuccess,
}: {
  uploading: boolean;
  success: boolean;
  questionCount: number;
  onCloseSuccess: () => void;
}) => {
  useEffect(() => {
    if (!uploading && !success) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!uploading) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [uploading, success]);

  if (!uploading && !success) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-slate-900/55 px-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-live="polite"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-2xl">
        {uploading ? (
          <>
            <Loader2 className="mx-auto h-12 w-12 animate-spin text-[#005EB8]" />
            <h2 className="mt-4 text-xl font-extrabold text-slate-800">Uploading questions…</h2>
            <p className="mt-2 text-sm text-slate-600">
              Please wait until the upload finishes. Large files can take a few minutes.
            </p>
          </>
        ) : (
          <>
            <CheckCircle className="mx-auto h-12 w-12 text-[#87C232]" />
            <h2 className="mt-4 text-xl font-extrabold text-slate-800">Uploaded successfully</h2>
            <p className="mt-2 text-sm text-slate-600">
              {questionCount > 0
                ? `${questionCount} question${questionCount === 1 ? "" : "s"} saved.`
                : "Questions saved."}
            </p>
            <button
              type="button"
              onClick={onCloseSuccess}
              className="mt-6 rounded-xl bg-[#005EB8] px-5 py-2.5 text-sm font-bold text-white"
            >
              OK
            </button>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
};

const CreateQuiz = () => {
  const [view, setView] = useState<ViewMode>("list");
  const [quizzes, setQuizzes] = useState<BankQuiz[]>([]);
  const [courses, setCourses] = useState<CourseOpt[]>([]);
  const [modules, setModules] = useState<QuizModule[]>([]);
  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [moduleTitle, setModuleTitle] = useState("");
  const [price, setPrice] = useState("0");
  const [moduleId, setModuleId] = useState("");
  const [activeModuleId, setActiveModuleId] = useState<number | null>(null);
  const [restrictToAssigned, setRestrictToAssigned] = useState(false);
  const [studentAssign, setStudentAssign] = useState<Record<number, "granted" | "payment_required">>({});
  const [studentMenuOpen, setStudentMenuOpen] = useState(false);
  const [pendingStudentIds, setPendingStudentIds] = useState<number[]>([]);
  const [assignAccessType, setAssignAccessType] = useState<"granted" | "payment_required">("granted");
  const studentMenuRef = useRef<HTMLDivElement | null>(null);
  const moduleApiReadyRef = useRef<boolean | null>(null);
  const [moduleApiReady, setModuleApiReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState(false);
  const [uploadedCount, setUploadedCount] = useState(0);
  const [pendingImportFile, setPendingImportFile] = useState<File | null>(null);
  const [pendingImportModule, setPendingImportModule] = useState(false);
  const [pendingAddModules, setPendingAddModules] = useState(false);
  const [moduleQuestions, setModuleQuestions] = useState<NonNullable<BankQuiz["questions"]>>([]);
  const [selectedModuleIds, setSelectedModuleIds] = useState<number[]>([]);
  const [sectionOrder, setSectionOrder] = useState<number[]>([]);
  const [moduleMenuOpen, setModuleMenuOpen] = useState(false);
  const moduleMenuRef = useRef<HTMLDivElement | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [passPercent, setPassPercent] = useState("70");
  const [duration, setDuration] = useState("");
  const [attemptsUnlimited, setAttemptsUnlimited] = useState(true);
  const [maxAttempts, setMaxAttempts] = useState("3");
  const [isPublished, setIsPublished] = useState(false);
  const [courseIds, setCourseIds] = useState<number[]>([]);
  const [questions, setQuestions] = useState<QuizQuestionDraft[]>([emptyQuestion("single")]);
  const [toast, setToast] = useState<{ show: boolean; message: string; type: "success" | "error" }>({
    show: false,
    message: "",
    type: "success",
  });

  const triggerToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ show: true, message, type });
    setTimeout(() => setToast((t) => ({ ...t, show: false })), 3200);
  };

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      if (moduleApiReadyRef.current == null) {
        const ready = await quizModuleApiAvailable();
        moduleApiReadyRef.current = ready;
        setModuleApiReady(ready);
      }
      const moduleReady = Boolean(moduleApiReadyRef.current);
      const requests: Array<Promise<any>> = [
        axios.get(`${API_BASE_URL}/quizzes`, { headers: authHeaders() }),
        axios.get(`${API_BASE_URL}/instructor/quiz-courses`, { headers: authHeaders() }),
      ];
      if (moduleReady) {
        requests.push(axios.get(`${API_BASE_URL}/quiz-modules`, { headers: authHeaders() }));
        requests.push(axios.get(`${API_BASE_URL}/admin/students`, { headers: authHeaders() }));
      }
      const [qRes, cRes, mRes, sRes] = await Promise.allSettled(requests);
      if (qRes.status === "fulfilled") {
        setQuizzes(Array.isArray(qRes.value.data) ? qRes.value.data : []);
      } else {
        setQuizzes([]);
        const detail = qRes.reason?.response?.data?.detail;
        triggerToast(typeof detail === "string" ? detail : "Failed to load quizzes.", "error");
      }
      setCourses(cRes.status === "fulfilled" && Array.isArray(cRes.value.data) ? cRes.value.data : []);
      setModules(
        moduleReady && mRes?.status === "fulfilled" && Array.isArray(mRes.value.data) ? mRes.value.data : []
      );
      setStudents(
        moduleReady && sRes?.status === "fulfilled" && Array.isArray(sRes.value.data)
          ? sRes.value.data.map((s: any) => ({ id: s.id, full_name: s.full_name, email: s.email }))
          : []
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    if (!studentMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!studentMenuRef.current?.contains(event.target as Node)) {
        setStudentMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [studentMenuOpen]);

  useEffect(() => {
    if (!moduleMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!moduleMenuRef.current?.contains(event.target as Node)) {
        setModuleMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [moduleMenuOpen]);

  const resetForm = () => {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setImageUrl("");
    setPassPercent("70");
    setDuration("");
    setAttemptsUnlimited(true);
    setMaxAttempts("3");
    setIsPublished(false);
    setCourseIds([]);
    setPrice("0");
    setModuleId("");
    setRestrictToAssigned(false);
    setStudentAssign({});
    setStudentMenuOpen(false);
    setPendingStudentIds([]);
    setAssignAccessType("granted");
    setSelectedModuleIds([]);
    setSectionOrder([]);
    setModuleMenuOpen(false);
    setPendingAddModules(false);
    setQuestions([emptyQuestion("single")]);
  };

  const openCreate = () => {
    resetForm();
    setActiveModuleId(null);
    setView("create");
  };

  const mapBankQuestions = (items: NonNullable<BankQuiz["questions"]> | undefined) =>
    (items || []).map((item) => ({
      prompt: item.prompt,
      question_type: item.question_type,
      points: item.points || 1,
      explanation: item.explanation || "",
      justification: item.justification || "",
      justification_link: item.justification_link || "",
      source_module_id: item.source_module_id ?? null,
      source_module_title: item.source_module_title ?? null,
      options: (item.options || []).map((o) => ({
        label: o.label,
        is_correct: Boolean(o.is_correct),
        match_side: (o.match_side as "left" | "right") || null,
        match_key: o.match_key || null,
      })),
    }));

  const openModule = async (id: number) => {
    resetForm();
    setActiveModuleId(id);
    setModuleQuestions([]);
    setView("module");
    try {
      const res = await axios.get(`${API_BASE_URL}/quiz-modules/${id}`, { headers: authHeaders() });
      setModuleQuestions(res.data?.questions || []);
    } catch (e: any) {
      setModuleQuestions([]);
      triggerToast(e?.response?.data?.detail || "Failed to load module questions.", "error");
    }
  };

  const backToList = async () => {
    resetForm();
    await loadList();
    if (activeModuleId) {
      setView("module");
      return;
    }
    setView("list");
  };

  const backToModules = async () => {
    resetForm();
    setActiveModuleId(null);
    setModuleQuestions([]);
    setView("list");
    await loadList();
  };

  const openManage = async (id: number) => {
    try {
      const res = await axios.get(`${API_BASE_URL}/quizzes/${id}`, { headers: authHeaders() });
      const q: BankQuiz = res.data;
      setEditingId(q.id);
      setTitle(q.title || "");
      setDescription(q.description || "");
      setImageUrl(q.image_url || "");
      setPassPercent(String(q.pass_percent ?? 70));
      setDuration(q.duration != null ? String(q.duration) : "");
      if (q.max_attempts != null && Number(q.max_attempts) > 0) {
        setAttemptsUnlimited(false);
        setMaxAttempts(String(q.max_attempts));
      } else {
        setAttemptsUnlimited(true);
        setMaxAttempts("3");
      }
      setIsPublished(Boolean(q.is_published));
      setCourseIds(q.course_ids || []);
      setPrice(String(q.price ?? 0));
      setAssignAccessType(Number(q.price || 0) > 0 ? "payment_required" : "granted");
      setStudentMenuOpen(false);
      setPendingStudentIds([]);
      setModuleId(q.module_id != null ? String(q.module_id) : "");
      setSelectedModuleIds(Array.isArray(q.module_ids) ? q.module_ids : q.module_id ? [q.module_id] : []);
      setSectionOrder(Array.isArray(q.module_ids) ? q.module_ids : q.module_id ? [q.module_id] : []);
      setActiveModuleId(null);
      setRestrictToAssigned(Boolean(q.restrict_to_assigned));
      if (moduleApiReadyRef.current) {
        try {
          const assignRes = await axios.get(`${API_BASE_URL}/quizzes/${id}/students`, { headers: authHeaders() });
          const next: Record<number, "granted" | "payment_required"> = {};
          (Array.isArray(assignRes.data) ? assignRes.data : []).forEach((row: any) => {
            next[Number(row.user_id)] = row.access_type === "payment_required" ? "payment_required" : "granted";
          });
          setStudentAssign(next);
        } catch {
          setStudentAssign({});
        }
      } else {
        setStudentAssign({});
      }
      if (q.questions?.length) {
        setQuestions(
          q.questions.map((item) => ({
            prompt: item.prompt,
            question_type: item.question_type,
            points: item.points || 1,
            explanation: item.explanation || "",
            justification: item.justification || "",
            justification_link: item.justification_link || "",
            source_module_id: item.source_module_id ?? null,
            source_module_title: item.source_module_title ?? null,
            options: (item.options || []).map((o) => ({
              label: o.label,
              is_correct: Boolean(o.is_correct),
              match_side: (o.match_side as "left" | "right") || null,
              match_key: o.match_key || null,
            })),
          }))
        );
      } else {
        setQuestions([emptyQuestion("single")]);
      }
      setView("manage");
    } catch {
      triggerToast("Failed to open quiz.", "error");
    }
  };

  const matchingPairs = (q: QuizQuestionDraft) => {
    const lefts = q.options.filter((o) => o.match_side === "left");
    const rightsByKey = Object.fromEntries(
      q.options.filter((o) => o.match_side === "right").map((o) => [o.match_key || "", o])
    );
    return lefts.map((left) => ({
      key: left.match_key || "",
      left,
      right:
        rightsByKey[left.match_key || ""] || {
          label: "",
          match_side: "right" as const,
          match_key: left.match_key,
          is_correct: false,
        },
    }));
  };

  const validateQuestions = (): string | null => {
    const real = questions.filter((q) => q.prompt.trim());
    if (!real.length) {
      return moduleApiReadyRef.current
        ? "Add module questions to the quiz first."
        : "Upload or add at least one question.";
    }
    for (let i = 0; i < real.length; i++) {
      const q = real[i];
      if (q.question_type === "matching") {
        const pairs = matchingPairs(q);
        if (pairs.length < 1) return `Question ${i + 1}: add matching pairs.`;
        for (const p of pairs) {
          if (!p.left.label.trim() || !p.right.label.trim()) {
            return `Question ${i + 1}: fill all matching left/right labels.`;
          }
        }
      } else {
        if (q.options.length < 2) return `Question ${i + 1} needs at least 2 options.`;
        if (q.options.some((o) => !o.label.trim())) return `Question ${i + 1} has an empty option.`;
        const correct = q.options.filter((o) => o.is_correct).length;
        if (q.question_type === "multi" && correct < 1) return `Question ${i + 1}: mark at least one correct option.`;
        if (q.question_type !== "multi" && correct !== 1) return `Question ${i + 1}: mark exactly one correct option.`;
      }
    }
    return null;
  };

  const resolvedMaxAttempts = () => {
    if (attemptsUnlimited) return null;
    const n = Math.max(1, Math.min(100, Number(maxAttempts) || 1));
    return n;
  };

  const createQuizOnly = async () => {
    if (!title.trim()) return triggerToast("Title is required.", "error");
    if (!attemptsUnlimited && !(Number(maxAttempts) > 0)) {
      return triggerToast("Enter a valid attempt limit (1–100).", "error");
    }
    setSaving(true);
    try {
      const created = await axios.post(
        `${API_BASE_URL}/quizzes`,
        {
          title: title.trim(),
          description: description.trim() || null,
          image_url: imageUrl.trim() || null,
          pass_percent: Math.max(0, Math.min(100, Number(passPercent) || 70)),
          duration: duration ? Number(duration) : null,
          max_attempts: resolvedMaxAttempts(),
          is_published: false,
          course_ids: courseIds,
          ...(moduleApiReadyRef.current
            ? {
                price: Math.max(0, Number(price) || 0),
                module_id: moduleId ? Number(moduleId) : null,
                restrict_to_assigned: restrictToAssigned,
              }
            : {}),
        },
        { headers: authHeaders() }
      );
      if (moduleApiReadyRef.current) {
        triggerToast("Quiz created. Select modules, add their questions, then publish.", "success");
        if (created.data?.id) {
          await openManage(created.data.id);
        } else {
          await backToList();
        }
      } else {
        triggerToast("Quiz created. Open it to upload questions from the template.", "success");
        await backToList();
      }
    } catch (e: any) {
      triggerToast(e?.response?.data?.detail || "Failed to create quiz.", "error");
    } finally {
      setSaving(false);
    }
  };

  const saveManageMeta = async () => {
    if (!editingId) return;
    if (!title.trim()) return triggerToast("Title is required.", "error");
    if (!attemptsUnlimited && !(Number(maxAttempts) > 0)) {
      return triggerToast("Enter a valid attempt limit (1–100).", "error");
    }
    setSaving(true);
    try {
      await axios.put(
        `${API_BASE_URL}/quizzes/${editingId}`,
        {
          title: title.trim(),
          description: description.trim() || null,
          image_url: imageUrl.trim() || null,
          pass_percent: Math.max(0, Math.min(100, Number(passPercent) || 70)),
          duration: duration ? Number(duration) : null,
          max_attempts: resolvedMaxAttempts(),
          is_published: isPublished,
          ...(moduleApiReadyRef.current
            ? {
                price: Math.max(0, Number(price) || 0),
                module_id: moduleId ? Number(moduleId) : null,
                restrict_to_assigned: restrictToAssigned,
              }
            : {}),
        },
        { headers: authHeaders() }
      );
      await axios.put(
        `${API_BASE_URL}/quizzes/${editingId}/assignments`,
        { course_ids: courseIds },
        { headers: authHeaders() }
      );
      if (moduleApiReadyRef.current) {
        await axios.put(
          `${API_BASE_URL}/quizzes/${editingId}/students`,
          {
            students: Object.entries(studentAssign).map(([userId, accessType]) => ({
              user_id: Number(userId),
              access_type: accessType,
            })),
          },
          { headers: authHeaders() }
        );
      }
      triggerToast("Quiz details saved.", "success");
      await loadList();
    } catch (e: any) {
      triggerToast(e?.response?.data?.detail || "Failed to save details.", "error");
    } finally {
      setSaving(false);
    }
  };

  const saveQuestionsAndMaybePublish = async (publish: boolean) => {
    if (!editingId) return;
    const err = validateQuestions();
    if (err) return triggerToast(err, "error");
    setSaving(true);
    try {
      await axios.put(
        `${API_BASE_URL}/quizzes/${editingId}`,
        {
          title: title.trim(),
          description: description.trim() || null,
          image_url: imageUrl.trim() || null,
          pass_percent: Math.max(0, Math.min(100, Number(passPercent) || 70)),
          duration: duration ? Number(duration) : null,
          max_attempts: resolvedMaxAttempts(),
          is_published: publish,
          ...(moduleApiReadyRef.current
            ? {
                price: Math.max(0, Number(price) || 0),
                module_id: moduleId ? Number(moduleId) : null,
                restrict_to_assigned: restrictToAssigned,
              }
            : {}),
        },
        { headers: authHeaders() }
      );
      await axios.put(
        `${API_BASE_URL}/quizzes/${editingId}/assignments`,
        { course_ids: courseIds },
        { headers: authHeaders() }
      );
      if (moduleApiReadyRef.current) {
        await axios.put(
          `${API_BASE_URL}/quizzes/${editingId}/students`,
          {
            students: Object.entries(studentAssign).map(([userId, accessType]) => ({
              user_id: Number(userId),
              access_type: accessType,
            })),
          },
          { headers: authHeaders() }
        );
      }
      await axios.put(
        `${API_BASE_URL}/quizzes/${editingId}/questions`,
        {
          pass_percent: Math.max(0, Math.min(100, Number(passPercent) || 70)),
          duration: duration ? Number(duration) : null,
          title: title.trim(),
          questions: questions
            .filter((q) => q.prompt.trim())
            .map((q, qi) => ({
              prompt: q.prompt.trim(),
              question_type: q.question_type,
              points: Math.max(1, Number(q.points) || 1),
              order: qi,
              explanation: (q.explanation || "").trim() || null,
              justification: (q.justification || "").trim() || null,
              justification_link: (q.justification_link || "").trim() || null,
              source_module_id: q.source_module_id ?? null,
              source_module_title: q.source_module_title ?? null,
              options: q.options.map((o, oi) => ({
                label: o.label.trim(),
                is_correct: Boolean(o.is_correct),
                order: oi,
                match_side: o.match_side || null,
                match_key: o.match_key || null,
              })),
            })),
        },
        { headers: authHeaders() }
      );
      setIsPublished(publish);
      triggerToast(publish ? "Quiz published." : "Questions saved.", "success");
      await loadList();
      if (publish) await backToList();
    } catch (e: any) {
      triggerToast(e?.response?.data?.detail || "Failed to save quiz.", "error");
    } finally {
      setSaving(false);
    }
  };

  const downloadTemplate = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/quizzes/template.xlsx`, {
        headers: authHeaders(),
        responseType: "blob",
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = "quiz_template.xlsx";
      a.click();
      window.URL.revokeObjectURL(url);
      triggerToast("Template downloaded. Fill questions + answers, then upload.", "success");
    } catch {
      triggerToast("Failed to download template.", "error");
    }
  };

  const hasExistingQuestions = () => questions.some((q) => q.prompt.trim());

  const requestImport = (file: File | null) => {
    if (!file || !editingId) {
      triggerToast("Open a created quiz first, then upload the template.", "error");
      return;
    }
    if (hasExistingQuestions()) {
      setPendingImportFile(file);
      setPendingImportModule(false);
      return;
    }
    void importExcel(file, "replace");
  };

  const importExcel = async (file: File | null, mode: "replace" | "append") => {
    if (!file || !editingId) {
      triggerToast("Open a created quiz first, then upload the template.", "error");
      return;
    }
    setPendingImportFile(null);
    setPendingImportModule(false);
    setUploadSuccess(false);
    setUploadedCount(0);
    setUploading(true);
    setSaving(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("mode", mode);
      const res = await axios.post(`${API_BASE_URL}/quizzes/${editingId}/import-excel`, form, {
        headers: authHeaders(),
        timeout: 10 * 60 * 1000,
      });
      const q: BankQuiz = res.data;
      if (q.questions?.length) {
        setQuestions(mapBankQuestions(q.questions));
      }
      const count = Number(q.question_count || q.questions?.length || 0);
      setUploadedCount(count);
      setUploadSuccess(true);
      triggerToast("Uploaded successfully.", "success");
      await loadList();
    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      triggerToast(typeof detail === "string" ? detail : "Import failed.", "error");
    } finally {
      setUploading(false);
      setSaving(false);
    }
  };

  const requestModuleImport = (file: File | null) => {
    if (!file || !activeModuleId) {
      triggerToast("Open a module first, then upload the template.", "error");
      return;
    }
    if (moduleQuestions.length > 0) {
      setPendingImportFile(file);
      setPendingImportModule(true);
      return;
    }
    void importModuleExcel(file, "replace");
  };

  const importModuleExcel = async (file: File | null, mode: "replace" | "append") => {
    if (!file || !activeModuleId) {
      triggerToast("Open a module first, then upload the template.", "error");
      return;
    }
    setPendingImportFile(null);
    setPendingImportModule(false);
    setUploadSuccess(false);
    setUploadedCount(0);
    setUploading(true);
    setSaving(true);
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("mode", mode);
      const res = await axios.post(`${API_BASE_URL}/quiz-modules/${activeModuleId}/import-excel`, form, {
        headers: authHeaders(),
        timeout: 10 * 60 * 1000,
      });
      setModuleQuestions(res.data?.questions || []);
      const count = Number(res.data?.question_count || res.data?.questions?.length || 0);
      setUploadedCount(count);
      setUploadSuccess(true);
      triggerToast("Module questions saved.", "success");
      await loadList();
    } catch (e: any) {
      const detail = e?.response?.data?.detail;
      triggerToast(typeof detail === "string" ? detail : "Module import failed.", "error");
    } finally {
      setUploading(false);
      setSaving(false);
    }
  };

  const quizSections = (() => {
    const groups = new Map<number, { key: string; title: string; count: number }>();
    let otherCount = 0;
    for (const q of questions) {
      if (!q.prompt.trim()) continue;
      const mid = q.source_module_id;
      if (!mid) {
        otherCount += 1;
        continue;
      }
      const group = groups.get(mid);
      if (group) group.count += 1;
      else groups.set(mid, { key: String(mid), title: q.source_module_title || `Module ${mid}`, count: 1 });
    }
    if (!groups.size) return [];
    const ids = [...sectionOrder.filter((id) => groups.has(id)), ...[...groups.keys()].filter((id) => !sectionOrder.includes(id))];
    const list = ids.map((id) => groups.get(id)!);
    if (otherCount) list.push({ key: "other", title: "Other questions", count: otherCount });
    return list;
  })();

  const toggleSelectedModule = (moduleId: number) => {
    setSelectedModuleIds((prev) =>
      prev.includes(moduleId) ? prev.filter((id) => id !== moduleId) : [...prev, moduleId]
    );
  };

  const applyModuleQuestionsToQuiz = async (mode: "replace" | "append") => {
    if (!editingId) {
      triggerToast("Create the quiz first, then add module questions.", "error");
      return;
    }
    if (!selectedModuleIds.length) {
      triggerToast("Select one or more modules.", "error");
      return;
    }
    setPendingAddModules(false);
    setSaving(true);
    try {
      const res = await axios.post(
        `${API_BASE_URL}/quizzes/${editingId}/add-modules`,
        { module_ids: selectedModuleIds, mode },
        { headers: authHeaders() }
      );
      const q: BankQuiz = res.data;
      if (q.questions?.length) setQuestions(mapBankQuestions(q.questions));
      setSelectedModuleIds(Array.isArray(q.module_ids) ? q.module_ids : selectedModuleIds);
      setSectionOrder(Array.isArray(q.module_ids) ? q.module_ids : selectedModuleIds);
      triggerToast("Module questions added to the quiz.", "success");
      await loadList();
    } catch (e: any) {
      triggerToast(e?.response?.data?.detail || "Failed to add module questions.", "error");
    } finally {
      setSaving(false);
    }
  };

  const requestAddModulesToQuiz = () => {
    if (!selectedModuleIds.length) {
      triggerToast("Select one or more modules.", "error");
      return;
    }
    if (hasExistingQuestions()) {
      setPendingAddModules(true);
      return;
    }
    void applyModuleQuestionsToQuiz("replace");
  };

  const setPublishFromList = async (quiz: BankQuiz, publish: boolean) => {
    if (publish && !quiz.question_count) {
      triggerToast(
        moduleApiReadyRef.current
          ? "Open the quiz, add module questions, then publish."
          : "Open the quiz and upload questions before publishing.",
        "error"
      );
      return;
    }
    try {
      await axios.put(
        `${API_BASE_URL}/quizzes/${quiz.id}`,
        { is_published: publish },
        { headers: authHeaders() }
      );
      triggerToast(publish ? "Quiz published." : "Quiz unpublished.", "success");
      await loadList();
    } catch (e: any) {
      triggerToast(e?.response?.data?.detail || (publish ? "Failed to publish." : "Failed to unpublish."), "error");
    }
  };

  const setPublishFromManage = async (publish: boolean) => {
    if (!editingId) return;
    if (publish) {
      const filled = questions.filter((q) => q.prompt.trim()).length;
      if (!filled) {
        triggerToast(
          moduleApiReadyRef.current
            ? "Add module questions to the quiz before publishing."
            : "Add or upload questions before publishing.",
          "error"
        );
        return;
      }
      await saveQuestionsAndMaybePublish(true);
      return;
    }
    setSaving(true);
    try {
      await axios.put(
        `${API_BASE_URL}/quizzes/${editingId}`,
        { is_published: false },
        { headers: authHeaders() }
      );
      setIsPublished(false);
      triggerToast("Quiz unpublished.", "success");
      await loadList();
    } catch (e: any) {
      triggerToast(e?.response?.data?.detail || "Failed to unpublish.", "error");
    } finally {
      setSaving(false);
    }
  };

  const deleteQuiz = async (id: number) => {
    if (!confirm("Delete this quiz and all attempts?")) return;
    try {
      await axios.delete(`${API_BASE_URL}/quizzes/${id}`, { headers: authHeaders() });
      triggerToast("Quiz deleted.", "success");
      await loadList();
    } catch {
      triggerToast("Failed to delete quiz.", "error");
    }
  };

  const toggleCourse = (id: number) => {
    setCourseIds((prev) => (prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]));
  };

  const setQuestionType = (index: number, type: QuizQuestionType) => {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === index
          ? { ...emptyQuestion(type), source_module_id: q.source_module_id, source_module_title: q.source_module_title }
          : q
      )
    );
  };

  const metaProps: MetaFieldsProps = {
    title,
    setTitle,
    description,
    setDescription,
    imageUrl,
    setImageUrl,
    passPercent,
    setPassPercent,
    attemptsUnlimited,
    setAttemptsUnlimited,
    maxAttempts,
    setMaxAttempts,
    isPublished,
    setIsPublished,
    courseIds,
    courses,
    toggleCourse,
    price,
    setPrice,
    moduleId,
    setModuleId,
    modules,
    restrictToAssigned,
    setRestrictToAssigned,
    moduleLocked: view === "create" && Boolean(activeModuleId),
    showPricingFields: moduleApiReady,
  };

  const createModule = async () => {
    if (!moduleTitle.trim()) return triggerToast("Module title is required.", "error");
    setSaving(true);
    try {
      await axios.post(
        `${API_BASE_URL}/quiz-modules`,
        { title: moduleTitle.trim() },
        { headers: authHeaders() }
      );
      setModuleTitle("");
      triggerToast("Quiz module created.", "success");
      await loadList();
    } catch (e: any) {
      triggerToast(e?.response?.data?.detail || "Failed to create module.", "error");
    } finally {
      setSaving(false);
    }
  };

  const deleteModule = async (id: number) => {
    if (!window.confirm("Delete this module and its saved questions? Quizzes that already used it will keep their questions.")) return;
    try {
      await axios.delete(`${API_BASE_URL}/quiz-modules/${id}`, { headers: authHeaders() });
      triggerToast("Module deleted.", "success");
      if (activeModuleId === id) {
        setActiveModuleId(null);
        setView("list");
      }
      await loadList();
    } catch (e: any) {
      triggerToast(e?.response?.data?.detail || "Failed to delete module.", "error");
    }
  };

  const persistStudentAssign = async (next: Record<number, "granted" | "payment_required">) => {
    if (!editingId || !moduleApiReadyRef.current) return;
    await axios.put(
      `${API_BASE_URL}/quizzes/${editingId}/students`,
      {
        students: Object.entries(next).map(([userId, accessType]) => ({
          user_id: Number(userId),
          access_type: accessType,
        })),
      },
      { headers: authHeaders() }
    );
  };

  const togglePendingStudent = (userId: number) => {
    setPendingStudentIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const assignSelectedStudents = async () => {
    if (!pendingStudentIds.length) {
      triggerToast("Select one or more students from the dropdown.", "error");
      return;
    }
    const next = { ...studentAssign };
    pendingStudentIds.forEach((id) => {
      next[id] = assignAccessType;
    });
    setStudentAssign(next);
    setPendingStudentIds([]);
    setStudentMenuOpen(false);
    setSaving(true);
    try {
      await persistStudentAssign(next);
      triggerToast("Students assigned.", "success");
    } catch (e: any) {
      triggerToast(e?.response?.data?.detail || "Failed to assign students.", "error");
    } finally {
      setSaving(false);
    }
  };

  const updateAssignedStudent = async (
    userId: number,
    accessType: "granted" | "payment_required" | null
  ) => {
    const next = { ...studentAssign };
    if (!accessType) delete next[userId];
    else next[userId] = accessType;
    setStudentAssign(next);
    setSaving(true);
    try {
      await persistStudentAssign(next);
      triggerToast(accessType ? "Student assignment updated." : "Student unassigned.", "success");
    } catch (e: any) {
      triggerToast(e?.response?.data?.detail || "Failed to update student assignment.", "error");
    } finally {
      setSaving(false);
    }
  };

  const renderQuizCard = (q: BankQuiz) => (
    <div key={q.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="aspect-video bg-slate-100">
        {q.image_url ? (
          <img src={resolveMediaUrl(q.image_url)} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-slate-300">
            <HelpCircle size={36} />
          </div>
        )}
      </div>
      <div className="p-5">
        <div className="mb-2 flex items-start justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-800">{q.title}</h2>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
              q.is_published ? "bg-green-50 text-green-700" : "bg-slate-100 text-slate-500"
            }`}
          >
            {q.is_published ? "Published" : "Draft"}
          </span>
        </div>
        <p className="mb-3 line-clamp-2 text-sm text-slate-500">{q.description || "No description"}</p>
        <p className="mb-4 text-xs font-semibold text-slate-400">
          {moduleApiReady && q.module_title ? `${q.module_title} · ` : ""}
          {q.question_count} question{q.question_count === 1 ? "" : "s"} · Pass {q.pass_percent}%
          {moduleApiReady ? (Number(q.price || 0) > 0 ? ` · ₹${q.price}` : " · Free") : ""}
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void openManage(q.id)}
            className="flex-1 rounded-xl bg-slate-100 py-2 text-sm font-bold text-slate-700 hover:bg-slate-200"
          >
            Open
          </button>
          {q.is_published ? (
            <button
              type="button"
              onClick={() => void setPublishFromList(q, false)}
              className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold text-amber-800"
            >
              Unpublish
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void setPublishFromList(q, true)}
              className="rounded-xl bg-[#005EB8] px-3 py-2 text-sm font-bold text-white"
            >
              Publish
            </button>
          )}
          <button
            type="button"
            onClick={() => void deleteQuiz(q.id)}
            className="rounded-xl px-3 py-2 text-sm font-bold text-red-500 hover:bg-red-50"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );

  const activeModule = modules.find((m) => m.id === activeModuleId) || null;

  if (view === "module" && !activeModule) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => void backToModules()}
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft size={16} /> Back to modules
        </button>
        <p className="text-sm text-slate-500">This module is no longer available.</p>
      </div>
    );
  }

  if (view === "module" && activeModule) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => void backToModules()}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft size={16} /> Back to modules
          </button>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void downloadTemplate()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
            >
              <FileSpreadsheet size={16} /> Download template
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h1 className="text-xl font-extrabold text-slate-800">{activeModule.title}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Upload questions and answers in this module using the same Excel template process.
          </p>
        </div>

        <div className="relative rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800">
                <FileSpreadsheet className="text-[#005EB8]" size={20} /> Upload questions
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Download the template, fill questions with correct answers, then upload. If this module already has questions, choose whether to remove the old ones or add the new ones.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => void downloadTemplate()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-60"
              >
                <Download size={16} /> Download template
              </button>
              <label
                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#005EB8] px-4 py-2 text-sm font-bold text-white ${
                  uploading || saving ? "pointer-events-none opacity-60" : ""
                }`}
              >
                {uploading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Uploading…
                  </>
                ) : (
                  <>
                    <Upload size={16} /> Upload Excel
                  </>
                )}
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  disabled={uploading}
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    e.target.value = "";
                    void requestModuleImport(f);
                  }}
                />
              </label>
            </div>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-xs text-slate-500">
            <li>
              <span className="font-semibold">single / multi:</span> option_a–d + <code className="rounded bg-slate-100 px-1">correct</code> (A or A,C)
            </li>
            <li>
              <span className="font-semibold">true_false:</span> <code className="rounded bg-slate-100 px-1">correct</code> = True or False
            </li>
            <li>
              <span className="font-semibold">matching:</span> match_left / match_right with the same prompt per pair
            </li>
            <li>
              <span className="font-semibold">explanation</span> /{" "}
              <span className="font-semibold">justification</span> /{" "}
              <span className="font-semibold">justification_link</span> (all optional): shown after submit under View answers; link opens in a new tab
            </li>
          </ul>
        </div>

        {moduleQuestions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
            <ClipboardList className="mx-auto mb-3 text-slate-300" size={36} />
            <p className="font-semibold text-slate-700">No questions saved in this module yet</p>
            <p className="mt-1 text-sm text-slate-500">Upload the question template here. The module will save the questions.</p>
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-lg font-bold text-slate-800">
              Saved questions ({moduleQuestions.length})
            </h2>
            <div className="space-y-3">
              {moduleQuestions.map((q, idx) => (
                <div key={q.id} className="rounded-xl border border-slate-100 px-3 py-3">
                  <p className="text-sm font-semibold text-slate-800">
                    {idx + 1}. {q.prompt}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {(q.options || [])
                      .filter((o) => o.is_correct)
                      .map((o) => o.label)
                      .join(", ") || "Answers saved"}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
        <QuizToast show={toast.show} type={toast.type} message={toast.message} />
        {pendingImportFile && pendingImportModule && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/55 px-4 backdrop-blur-[2px]">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
              <h2 className="text-lg font-extrabold text-slate-800">This module already has questions</h2>
              <p className="mt-2 text-sm text-slate-600">
                Choose how to use the uploaded file. Quizzes that already used this module keep their current questions.
              </p>
              <div className="mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => void importModuleExcel(pendingImportFile, "replace")}
                  className="rounded-xl bg-[#005EB8] px-4 py-2.5 text-sm font-bold text-white"
                >
                  Remove old questions and upload
                </button>
                <button
                  type="button"
                  onClick={() => void importModuleExcel(pendingImportFile, "append")}
                  className="rounded-xl border border-[#005EB8] bg-white px-4 py-2.5 text-sm font-bold text-[#005EB8]"
                >
                  Add these questions with existing questions
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingImportFile(null);
                    setPendingImportModule(false);
                  }}
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-500"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
        <QuizUploadOverlay
          uploading={uploading}
          success={uploadSuccess}
          questionCount={uploadedCount}
          onCloseSuccess={() => setUploadSuccess(false)}
        />
      </div>
    );
  }

  if (view === "create") {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => void backToList()}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft size={16} /> Back to quizzes
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void createQuizOnly()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#005EB8] px-4 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-60"
          >
            {saving ? "Creating…" : "Create quiz"}
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h1 className="mb-1 text-xl font-extrabold text-slate-800">
            Create quiz
          </h1>
          <p className="mb-5 text-sm text-slate-500">
            {moduleApiReady
              ? "Step 1: add title, description, and thumbnail. After creating, select modules, add their questions, then publish."
              : "Step 1: add title, description, and thumbnail. After creating, open the quiz to upload questions."}
          </p>
          <MetaFields {...metaProps} />
        </div>
        <QuizToast show={toast.show} type={toast.type} message={toast.message} />
      </div>
    );
  }

  if (view === "manage" && editingId) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => void backToList()}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft size={16} /> Back to quizzes
          </button>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveManageMeta()}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-60"
            >
              Save details
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveQuestionsAndMaybePublish(false)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-60"
            >
              Save questions
            </button>
            {isPublished ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => void setPublishFromManage(false)}
                className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-bold text-amber-800 disabled:opacity-60"
              >
                Unpublish
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={() => void setPublishFromManage(true)}
                className="rounded-xl bg-[#005EB8] px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
              >
                Publish quiz
              </button>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h1 className="mb-1 text-xl font-extrabold text-slate-800">Manage quiz</h1>
          <p className="mb-5 text-sm text-slate-500">
            {moduleApiReady
              ? "Step 2: select modules, add their saved questions into this quiz, then publish."
              : "Step 2: upload questions from the Excel template (with answers), then publish."}
          </p>
          <MetaFields {...metaProps} showPublishToggle />
        </div>

        {!moduleApiReady && (
        <div className="relative rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-800">
                <FileSpreadsheet className="text-[#005EB8]" size={20} /> Upload quiz template
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Download the template, fill questions with correct answers, then upload. If this quiz already has questions, choose whether to remove the old ones or add the new ones.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={() => void downloadTemplate()}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 disabled:opacity-60"
              >
                <Download size={16} /> Download template
              </button>
              <label
                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#005EB8] px-4 py-2 text-sm font-bold text-white ${
                  uploading || saving ? "pointer-events-none opacity-60" : ""
                }`}
              >
                {uploading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" /> Uploading…
                  </>
                ) : (
                  <>
                    <Upload size={16} /> Upload Excel
                  </>
                )}
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  disabled={uploading}
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    e.target.value = "";
                    requestImport(f);
                  }}
                />
              </label>
            </div>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-xs text-slate-500">
            <li>
              <span className="font-semibold">single / multi:</span> option_a–d + <code className="rounded bg-slate-100 px-1">correct</code> (A or A,C)
            </li>
            <li>
              <span className="font-semibold">true_false:</span> <code className="rounded bg-slate-100 px-1">correct</code> = True or False
            </li>
            <li>
              <span className="font-semibold">matching:</span> match_left / match_right with the same prompt per pair
            </li>
            <li>
              <span className="font-semibold">explanation</span> /{" "}
              <span className="font-semibold">justification</span> /{" "}
              <span className="font-semibold">justification_link</span> (all optional): shown after submit under View answers; link opens in a new tab
            </li>
          </ul>
        </div>
        )}

        {moduleApiReady && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-1 text-lg font-bold text-slate-800">Add modules to quiz</h2>
          <p className="mb-4 text-sm text-slate-500">
            Select one or more modules. Each module becomes a section of this quiz, in the order you select them.
          </p>
          {modules.length === 0 ? (
            <p className="text-sm text-slate-400">No modules yet. Create a module and save questions there first.</p>
          ) : (
            <div className="space-y-3">
              <div ref={moduleMenuRef}>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">
                  Modules
                </label>
                <button
                  type="button"
                  onClick={() => setModuleMenuOpen((open) => !open)}
                  className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-sm text-slate-700 outline-none focus:border-[#005EB8]"
                >
                  <span className="truncate">
                    {selectedModuleIds.length
                      ? `${selectedModuleIds.length} module${selectedModuleIds.length === 1 ? "" : "s"} selected`
                      : "Select modules"}
                  </span>
                  <ChevronDown size={16} className={`shrink-0 text-slate-400 ${moduleMenuOpen ? "rotate-180" : ""}`} />
                </button>
                {moduleMenuOpen && (
                  <div className="mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                    {modules.map((m) => {
                      const selected = selectedModuleIds.includes(m.id);
                      const count = m.question_count || 0;
                      return (
                        <label
                          key={m.id}
                          className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-700 hover:bg-slate-50"
                        >
                          <input
                            type="checkbox"
                            checked={selected}
                            onChange={() => toggleSelectedModule(m.id)}
                          />
                          <span className="min-w-0">
                            <span className="block truncate font-medium">{m.title}</span>
                            <span className="block truncate text-xs text-slate-400">
                              {count} question{count === 1 ? "" : "s"}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => requestAddModulesToQuiz()}
                className="rounded-xl bg-[#005EB8] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
              >
                Add to quiz
              </button>
              {quizSections.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Quiz sections</p>
                  <ol className="space-y-1 text-sm text-slate-700">
                    {quizSections.map((section, index) => (
                      <li key={section.key} className="flex justify-between gap-3">
                        <span className="min-w-0 truncate">
                          <span className="font-semibold">Section {index + 1}:</span> {section.title}
                        </span>
                        <span className="shrink-0 text-xs text-slate-400">
                          {section.count} question{section.count === 1 ? "" : "s"}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}
        </div>
        )}

        {moduleApiReady && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-1 text-lg font-bold text-slate-800">Assign to students</h2>
          <p className="mb-4 text-sm text-slate-500">
            Open the dropdown, select one or more students, then assign them. Grant access without payment, or require the quiz amount.
          </p>
          {students.length === 0 ? (
            <p className="text-sm text-slate-400">No students found.</p>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1" ref={studentMenuRef}>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">
                    Students
                  </label>
                  <button
                    type="button"
                    onClick={() => setStudentMenuOpen((open) => !open)}
                    className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-left text-sm text-slate-700 outline-none focus:border-[#005EB8]"
                  >
                    <span className="truncate">
                      {pendingStudentIds.length
                        ? `${pendingStudentIds.length} student${pendingStudentIds.length === 1 ? "" : "s"} selected`
                        : "Select students"}
                    </span>
                    <ChevronDown size={16} className={`shrink-0 text-slate-400 ${studentMenuOpen ? "rotate-180" : ""}`} />
                  </button>
                  {studentMenuOpen && (
                    <div className="mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                      {students.map((s) => {
                        const selected = pendingStudentIds.includes(s.id);
                        return (
                          <label
                            key={s.id}
                            className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-700 hover:bg-slate-50"
                          >
                            <input
                              type="checkbox"
                              checked={selected}
                              onChange={() => togglePendingStudent(s.id)}
                            />
                            <span className="min-w-0">
                              <span className="block truncate font-medium">{s.full_name || s.email}</span>
                              <span className="block truncate text-xs text-slate-400">{s.email}</span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="sm:w-56">
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-500">
                    Access
                  </label>
                  <select
                    value={assignAccessType}
                    onChange={(e) =>
                      setAssignAccessType(e.target.value === "payment_required" ? "payment_required" : "granted")
                    }
                    className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-[#005EB8]"
                  >
                    <option value="granted">Access without payment</option>
                    <option value="payment_required">Payment required</option>
                  </select>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void assignSelectedStudents()}
                  className="rounded-xl bg-[#005EB8] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
                >
                  Assign
                </button>
              </div>

              {Object.keys(studentAssign).length === 0 ? (
                <p className="text-sm text-slate-400">No students assigned yet.</p>
              ) : (
                <div className="space-y-2">
                  {students
                    .filter((s) => studentAssign[s.id])
                    .map((s) => (
                      <div
                        key={s.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-700">{s.full_name || s.email}</p>
                          <p className="truncate text-xs text-slate-400">{s.email}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={studentAssign[s.id]}
                            disabled={saving}
                            onChange={(e) =>
                              void updateAssignedStudent(
                                s.id,
                                e.target.value === "payment_required" ? "payment_required" : "granted"
                              )
                            }
                            className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                          >
                            <option value="granted">Access without payment</option>
                            <option value="payment_required">Payment required</option>
                          </select>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void updateAssignedStudent(s.id, null)}
                            className="rounded-lg px-2 py-1 text-xs font-bold text-red-500 hover:bg-red-50 disabled:opacity-60"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-slate-800">
                Questions ({questions.filter((q) => q.prompt.trim()).length})
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                {moduleApiReady
                  ? "Questions added from the selected modules appear here. Review them, then publish."
                  : "Uploaded questions appear here. You can also add or edit questions manually, then publish."}
              </p>
            </div>
            {moduleApiReady ? null : (
              <button
                type="button"
                onClick={() => setQuestions((prev) => [...prev, emptyQuestion("single")])}
                className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-2 text-sm font-bold text-slate-700"
              >
                <Plus size={16} /> Add question
              </button>
            )}
          </div>

          {!hasExistingQuestions() ? (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
              <ClipboardList className="mx-auto mb-3 text-slate-300" size={32} />
              <p className="font-semibold text-slate-700">No questions in this quiz yet</p>
              <p className="mt-1 text-sm text-slate-500">
                {moduleApiReady
                  ? "Select one or more modules, then add their saved questions."
                  : "Upload the question template, or add questions manually."}
              </p>
            </div>
          ) : (
          <div className="space-y-4">
            {questions.map((q, qi) => (
              <div key={qi} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wide text-slate-400">Question {qi + 1}</span>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== qi))}
                      className="text-xs font-bold text-red-500"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <div className="mb-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-500">Type</label>
                    <select
                      value={q.question_type}
                      onChange={(e) => setQuestionType(qi, e.target.value as QuizQuestionType)}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="single">Multiple choice (single)</option>
                      <option value="multi">Multi-select</option>
                      <option value="true_false">True / False</option>
                      <option value="matching">Matching</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-500">Points</label>
                    <input
                      type="number"
                      min={1}
                      value={q.points}
                      onChange={(e) =>
                        setQuestions((prev) =>
                          prev.map((qq, i) => (i === qi ? { ...qq, points: Number(e.target.value) || 1 } : qq))
                        )
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <label className="mb-1 block text-xs font-bold text-slate-500">Prompt</label>
                <textarea
                  rows={2}
                  value={q.prompt}
                  onChange={(e) =>
                    setQuestions((prev) => prev.map((qq, i) => (i === qi ? { ...qq, prompt: e.target.value } : qq)))
                  }
                  className="mb-3 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                />
                {q.question_type === "matching" ? (
                  <div className="space-y-2">
                    {matchingPairs(q).map((pair) => (
                      <div key={pair.key} className="grid grid-cols-[1fr_1fr_auto] gap-2">
                        <input
                          value={pair.left.label}
                          onChange={(e) =>
                            setQuestions((prev) =>
                              prev.map((qq, i) =>
                                i === qi
                                  ? {
                                      ...qq,
                                      options: qq.options.map((o) =>
                                        o.match_key === pair.key && o.match_side === "left"
                                          ? { ...o, label: e.target.value }
                                          : o
                                      ),
                                    }
                                  : qq
                              )
                            )
                          }
                          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                          placeholder="Left"
                        />
                        <input
                          value={pair.right.label}
                          onChange={(e) =>
                            setQuestions((prev) =>
                              prev.map((qq, i) =>
                                i === qi
                                  ? {
                                      ...qq,
                                      options: qq.options.map((o) =>
                                        o.match_key === pair.key && o.match_side === "right"
                                          ? { ...o, label: e.target.value }
                                          : o
                                      ),
                                    }
                                  : qq
                              )
                            )
                          }
                          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                          placeholder="Right"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setQuestions((prev) =>
                              prev.map((qq, i) =>
                                i === qi ? { ...qq, options: qq.options.filter((o) => o.match_key !== pair.key) } : qq
                              )
                            )
                          }
                          className="p-2 text-red-500"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        const key = `p${Date.now()}`;
                        setQuestions((prev) =>
                          prev.map((qq, i) =>
                            i === qi
                              ? {
                                  ...qq,
                                  options: [
                                    ...qq.options,
                                    { label: "", is_correct: false, match_side: "left", match_key: key },
                                    { label: "", is_correct: false, match_side: "right", match_key: key },
                                  ],
                                }
                              : qq
                          )
                        );
                      }}
                      className="text-sm font-bold text-[#005EB8]"
                    >
                      + Add pair
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {q.options.map((opt, oi) => (
                      <div key={oi} className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setQuestions((prev) =>
                              prev.map((qq, i) => {
                                if (i !== qi) return qq;
                                if (qq.question_type === "multi") {
                                  return {
                                    ...qq,
                                    options: qq.options.map((o, j) =>
                                      j === oi ? { ...o, is_correct: !o.is_correct } : o
                                    ),
                                  };
                                }
                                return {
                                  ...qq,
                                  options: qq.options.map((o, j) => ({ ...o, is_correct: j === oi })),
                                };
                              })
                            )
                          }
                          className={`flex h-7 w-7 shrink-0 items-center justify-center border-2 text-xs font-bold text-white ${
                            q.question_type === "multi" ? "rounded-md" : "rounded-full"
                          }`}
                          style={{
                            borderColor: opt.is_correct ? "#87C232" : "#e2e8f0",
                            background: opt.is_correct ? "#87C232" : "white",
                          }}
                        >
                          {opt.is_correct ? "✓" : ""}
                        </button>
                        <input
                          value={opt.label}
                          disabled={q.question_type === "true_false"}
                          onChange={(e) =>
                            setQuestions((prev) =>
                              prev.map((qq, i) =>
                                i === qi
                                  ? {
                                      ...qq,
                                      options: qq.options.map((o, j) =>
                                        j === oi ? { ...o, label: e.target.value } : o
                                      ),
                                    }
                                  : qq
                              )
                            )
                          }
                          className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm disabled:opacity-80"
                        />
                      </div>
                    ))}
                    {q.question_type !== "true_false" && (
                      <button
                        type="button"
                        onClick={() =>
                          setQuestions((prev) =>
                            prev.map((qq, i) =>
                              i === qi
                                ? { ...qq, options: [...qq.options, { label: "", is_correct: false }] }
                                : qq
                            )
                          )
                        }
                        className="text-sm font-bold text-[#005EB8]"
                      >
                        + Add option
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
          )}
        </div>
        <QuizToast show={toast.show} type={toast.type} message={toast.message} />
        {pendingImportFile && !pendingImportModule && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/55 px-4 backdrop-blur-[2px]">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
              <h2 className="text-lg font-extrabold text-slate-800">This quiz already has questions</h2>
              <p className="mt-2 text-sm text-slate-600">
                Choose how to use the uploaded file. Student results already saved stay as they are.
              </p>
              <div className="mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => void importExcel(pendingImportFile, "replace")}
                  className="rounded-xl bg-[#005EB8] px-4 py-2.5 text-sm font-bold text-white"
                >
                  Remove old questions and upload
                </button>
                <button
                  type="button"
                  onClick={() => void importExcel(pendingImportFile, "append")}
                  className="rounded-xl border border-[#005EB8] bg-white px-4 py-2.5 text-sm font-bold text-[#005EB8]"
                >
                  Add these questions with existing questions
                </button>
                <button
                  type="button"
                  onClick={() => setPendingImportFile(null)}
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-500"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
        {pendingAddModules && (
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/55 px-4 backdrop-blur-[2px]">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
              <h2 className="text-lg font-extrabold text-slate-800">This quiz already has questions</h2>
              <p className="mt-2 text-sm text-slate-600">
                Choose how to add the selected module questions. Student results already saved stay as they are.
              </p>
              <div className="mt-5 flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => void applyModuleQuestionsToQuiz("replace")}
                  className="rounded-xl bg-[#005EB8] px-4 py-2.5 text-sm font-bold text-white"
                >
                  Remove old questions and add modules
                </button>
                <button
                  type="button"
                  onClick={() => void applyModuleQuestionsToQuiz("append")}
                  className="rounded-xl border border-[#005EB8] bg-white px-4 py-2.5 text-sm font-bold text-[#005EB8]"
                >
                  Add module questions with existing questions
                </button>
                <button
                  type="button"
                  onClick={() => setPendingAddModules(false)}
                  className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-500"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}
        <QuizUploadOverlay
          uploading={uploading}
          success={uploadSuccess}
          questionCount={uploadedCount}
          onCloseSuccess={() => setUploadSuccess(false)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-800">
            <HelpCircle className="text-[#005EB8]" /> Create Quiz
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {moduleApiReady
              ? "1) Create a module and save questions · 2) Create a quiz · 3) Select modules and add them to the quiz · 4) Publish"
              : "1) Create quiz (title, description, thumbnail) · 2) Open it · 3) Upload template · 4) Publish"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void downloadTemplate()}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700"
          >
            <FileSpreadsheet size={16} /> Download template
          </button>
          <button
            type="button"
            onClick={() => openCreate()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#005EB8] px-4 py-2 text-sm font-bold text-white"
          >
            <Plus size={16} /> New quiz
          </button>
        </div>
      </div>

      {moduleApiReady && (
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-lg font-bold text-slate-800">Quiz modules</h2>
        <div className="mb-3 flex flex-wrap gap-2">
          <input
            value={moduleTitle}
            onChange={(e) => setModuleTitle(e.target.value)}
            placeholder="New module name"
            className="min-w-[220px] flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#005EB8]"
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => void createModule()}
            className="rounded-xl bg-[#005EB8] px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
          >
            Create module
          </button>
        </div>
        {modules.length === 0 ? (
          <p className="text-sm text-slate-400">No modules yet. Create a module, open it, then save questions.</p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {modules.map((m) => {
              const count = m.question_count || 0;
              return (
                <div key={m.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <h3 className="text-base font-bold text-slate-800">{m.title}</h3>
                  <p className="mt-1 text-xs font-semibold text-slate-400">
                    {count} question{count === 1 ? "" : "s"}
                  </p>
                  <div className="mt-4 flex gap-2">
                    <button
                      type="button"
                      onClick={() => openModule(m.id)}
                      className="flex-1 rounded-xl bg-[#005EB8] py-2 text-sm font-bold text-white"
                    >
                      Open module
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteModule(m.id)}
                      className="rounded-xl px-3 py-2 text-sm font-bold text-red-500 hover:bg-red-50"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      )}

      {loading ? (
        <p className="text-slate-500">Loading quizzes…</p>
      ) : quizzes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
          <ClipboardList className="mx-auto mb-3 text-slate-300" size={36} />
          <p className="font-semibold text-slate-700">No quizzes yet</p>
          <p className="mt-1 text-sm text-slate-500">
            {moduleApiReady
              ? "Create a quiz, select modules, add their questions, then publish."
              : "Create a quiz first, then open it to upload questions."}
          </p>
        </div>
      ) : (
        <section>
          <h2 className="mb-3 text-sm font-extrabold uppercase tracking-wide text-slate-500">
            Quizzes
          </h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {quizzes.map(renderQuizCard)}
          </div>
        </section>
      )}
      <QuizToast show={toast.show} type={toast.type} message={toast.message} />
      <QuizUploadOverlay
        uploading={uploading}
        success={uploadSuccess}
        questionCount={uploadedCount}
        onCloseSuccess={() => setUploadSuccess(false)}
      />
    </div>
  );
};

export default CreateQuiz;


import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import axios from "axios";
import API_BASE_URL from "./config";
import NativeQuizPlayer from "./components/NativeQuizPlayer";
import { getValidSession } from "./utils/session";
import { payToUnlockQuiz, quizPaymentErrorMessage } from "./utils/quizPayment";

const BankQuizTake = () => {
  const { quizId } = useParams();
  const navigate = useNavigate();
  const id = Number(quizId);
  const [title, setTitle] = useState("Quiz");
  const [price, setPrice] = useState(0);
  const [needsPayment, setNeedsPayment] = useState(false);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");
  const [ready, setReady] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!Number.isFinite(id)) return;
    const token = localStorage.getItem("token");
    const headers = { Authorization: `Bearer ${token}` };
    setReady(false);
    setPayError("");
    Promise.all([
      axios.get(`${API_BASE_URL}/quizzes/${id}/take`, { headers }),
      axios.get(`${API_BASE_URL}/quizzes/available`, { headers }).catch(() => ({ data: [] })),
    ])
      .then(([takeRes, availableRes]) => {
        setTitle(takeRes.data.title || "Quiz");
        const listed = Array.isArray(availableRes.data)
          ? availableRes.data.find((quiz: { id?: number }) => Number(quiz.id) === id)
          : null;
        setPrice(Number(listed?.price || takeRes.data.price || 0));
        setNeedsPayment(false);
        setReady(true);
      })
      .catch((err) => {
        const detail = String(err?.response?.data?.detail || "");
        setTitle("Quiz");
        if (err?.response?.status === 402 || /payment is required/i.test(detail)) {
          axios
            .get(`${API_BASE_URL}/quizzes/available`, { headers })
            .then((availableRes) => {
              const listed = Array.isArray(availableRes.data)
                ? availableRes.data.find((quiz: { id?: number; title?: string; price?: number }) => Number(quiz.id) === id)
                : null;
              setTitle(listed?.title || "Quiz");
              setPrice(Number(listed?.price || 0));
            })
            .catch(() => undefined);
          setNeedsPayment(true);
          setReady(true);
          return;
        }
        setNeedsPayment(false);
        setReady(true);
      });
  }, [id, reloadKey]);

  const payNow = async () => {
    setPaying(true);
    setPayError("");
    try {
      const session = getValidSession();
      await payToUnlockQuiz({
        quizId: id,
        title,
        studentName: session?.email || "Student",
        studentEmail: session?.email || "",
      });
      setNeedsPayment(false);
      setReloadKey((value) => value + 1);
    } catch (err) {
      setPayError(quizPaymentErrorMessage(err, "Could not start quiz payment."));
    } finally {
      setPaying(false);
    }
  };

  if (!Number.isFinite(id)) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-500">
        Invalid quiz
      </div>
    );
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center text-slate-500">
        Loading quiz…
      </div>
    );
  }

  if (needsPayment) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <h1 className="text-xl font-extrabold text-slate-800">{title}</h1>
          <p className="mt-2 text-sm text-slate-500">
            Pay the quiz amount once with Razorpay to unlock this quiz.
          </p>
          {price > 0 && (
            <p className="mt-4 text-2xl font-extrabold text-slate-800">₹{price}</p>
          )}
          {payError && <p className="mt-3 text-sm font-medium text-red-600">{payError}</p>}
          <button
            type="button"
            disabled={paying}
            onClick={() => void payNow()}
            className="mt-5 w-full rounded-xl bg-[#87C232] py-2.5 text-sm font-bold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {paying ? "Opening Razorpay…" : price > 0 ? `Pay ₹${price} to unlock` : "Pay to unlock"}
          </button>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="mt-3 w-full rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-slate-600"
          >
            Back
          </button>
        </div>
      </div>
    );
  }

  return (
    <NativeQuizPlayer
      key={reloadKey}
      quizId={id}
      lessonTitle={title}
      onBack={() => navigate(-1)}
    />
  );
};

export default BankQuizTake;

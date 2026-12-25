import axios from "axios";
import API_BASE_URL from "../config";
import { loadRazorpayScript } from "./loadRazorpay";
import { resolveRazorpayCheckoutKey } from "./razorpayConfig";

type PayQuizOptions = {
  quizId: number;
  title: string;
  studentName?: string;
  studentEmail?: string;
};

function authHeaders() {
  return { Authorization: `Bearer ${localStorage.getItem("token") || ""}` };
}

function paymentError(err: unknown, fallback: string): string {
  const ax = err as { response?: { data?: { detail?: unknown; message?: unknown } }; message?: string };
  const detail = ax.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  const message = ax.response?.data?.message;
  if (typeof message === "string" && message.trim()) return message;
  if (ax.message) return ax.message;
  return fallback;
}

/** One-time Razorpay unlock for the admin-set quiz price. After verify, this student keeps access to this quiz. */
export async function payToUnlockQuiz(opts: PayQuizOptions): Promise<"unlocked" | "paid"> {
  const orderRes = await axios.post(`${API_BASE_URL}/quizzes/${opts.quizId}/create-order`, {}, { headers: authHeaders() });
  if (orderRes.data?.free || orderRes.data?.already_unlocked) {
    return "unlocked";
  }

  const checkoutKey = resolveRazorpayCheckoutKey(orderRes.data?.key_id);
  if (!checkoutKey) {
    throw new Error("Razorpay is not configured. Please contact support.");
  }

  const loaded = await loadRazorpayScript();
  if (!loaded) {
    throw new Error("Payment gateway failed to load. Check your connection.");
  }

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
    };

    const rzp = new (window as any).Razorpay({
      key: checkoutKey,
      amount: orderRes.data.amount,
      currency: orderRes.data.currency || "INR",
      name: "Cloud Vaathi Pro",
      description: `Unlock ${opts.title}`,
      order_id: orderRes.data.id,
      handler: async (response: {
        razorpay_payment_id: string;
        razorpay_order_id: string;
        razorpay_signature: string;
      }) => {
        try {
          await axios.post(
            `${API_BASE_URL}/quizzes/${opts.quizId}/payment/verify`,
            {
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature,
            },
            { headers: authHeaders() }
          );
          finish(() => resolve());
        } catch (verifyErr) {
          finish(() => reject(new Error(paymentError(verifyErr, "Payment succeeded, but unlock failed. Contact support."))));
        }
      },
      modal: {
        ondismiss: () => finish(() => reject(new Error("Payment cancelled."))),
      },
      prefill: {
        name: opts.studentName || "Student",
        email: opts.studentEmail || "",
      },
      theme: { color: "#005EB8" },
    });
    rzp.on("payment.failed", (response: { error?: { description?: string; reason?: string } }) => {
      const reason = response?.error?.description || response?.error?.reason || "Payment failed.";
      finish(() => reject(new Error(reason)));
    });
    rzp.open();
  });

  return "paid";
}

export function quizPaymentErrorMessage(err: unknown, fallback: string): string {
  return paymentError(err, fallback);
}

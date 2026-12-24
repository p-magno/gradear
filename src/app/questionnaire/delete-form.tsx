"use client";
import { useState, type FormEvent } from "react";
import { Website, limitReason, primary } from "./questionnaire";
export function DeleteForm() {
  const [status, setStatus] = useState<number>();
  const [reason, setReason] = useState<string>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setStatus(0);
    setReason(undefined);
    try {
      const response = await fetch("/api/questionnaire/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: String(data.get("code")).trim(),
          website: data.get("website"),
        }),
      });
      setReason(await limitReason(response));
      setStatus(response.status);
    } catch {
      setStatus(502);
    }
  }
  return (
    <section className="mt-6">
      <h3 className="text-lg font-semibold">Apagar minha resposta</h3>
      <form className="mt-3 space-y-3" onSubmit={submit}>
        <Website />
        <label className="block">
          Código da resposta
          <input
            name="code"
            required
            autoComplete="off"
            className="mt-1 block min-h-11 w-full rounded-control border border-line-strong px-3"
            onChange={() => setStatus(undefined)}
            disabled={status === 0}
          />
        </label>
        <button
          type="submit"
          className={primary}
          disabled={status === 0 || status === 202}
        >
          Apagar minha resposta
        </button>
        {status === 202 && (
          <p role="status">
            Pedido registrado. A resposta será apagada na próxima rodada
            semanal.
          </p>
        )}
        {!!status && status !== 202 && (
          <p role="alert">
            {status === 400
              ? "Confira o código da resposta."
              : (reason ??
                "Não foi possível registrar o pedido. Tente novamente mais tarde.")}
          </p>
        )}
      </form>
    </section>
  );
}

import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

const CHECK_MS = 5 * 60_000;
const TRIED_KEY = "signflowReloadedFor";
// Имя главного файла сборки меняется с каждой версией.
const BUNDLE = /\/assets\/index-[\w-]+\.js/;

const loadedBundle = () =>
  Array.from(document.scripts)
    .map((script) => script.src.match(BUNDLE)?.[0])
    .find(Boolean);

/** Главный файл версии, которая лежит на сервере, или null, если не узнать. */
async function publishedBundle(): Promise<string | null> {
  try {
    const response = await fetch("/index.html", { cache: "no-store" });
    if (!response.ok) return null;
    return (await response.text()).match(BUNDLE)?.[0] ?? null;
  } catch {
    // Нет связи или сервер как раз обновляют — узнаем в следующий раз.
    return null;
  }
}

/**
 * Подхватывает новую версию сайта без F5.
 *
 * Страница перезагружается не сразу, а при следующем переходе: иначе
 * пропало бы то, что человек сейчас вводит.
 */
export function VersionWatcher() {
  const { pathname } = useLocation();
  const previous = useRef(pathname);
  const pending = useRef<string | null>(null);
  // Подписант приходит по ссылке на один раз, ему следить не за чем.
  const enabled = import.meta.env.PROD && !pathname.startsWith("/sign/");

  useEffect(() => {
    if (!enabled) return;
    const check = async () => {
      if (document.hidden) return;
      const published = await publishedBundle();
      if (published) pending.current = published === loadedBundle() ? null : published;
    };
    check();
    const timer = setInterval(check, CHECK_MS);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [enabled]);

  useEffect(() => {
    const from = previous.current;
    previous.current = pathname;
    const version = pending.current;
    if (!version || from === pathname) return;
    // Сразу после входа открывается окно «смените пароль», перезагрузка бы
    // его закрыла.
    if (from === "/login") return;
    // Одна попытка на версию: если браузер снова отдал старую страницу,
    // перезагружаться на каждом переходе нельзя.
    if (sessionStorage.getItem(TRIED_KEY) === version) return;
    sessionStorage.setItem(TRIED_KEY, version);
    window.location.reload();
  }, [pathname]);

  return null;
}

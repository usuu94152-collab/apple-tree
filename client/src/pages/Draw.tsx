import { useEffect, useRef, useState } from "react";
import {
  Artwork,
  StageId,
  StagePolicy,
  actions,
} from "../../../shared/protocol";
import { stageIds, stageNames, vehicles } from "../three/stage";
import {
  Design,
  FaceId,
  HatId,
  ItemId,
  KindId,
  Region,
  colors,
  defaultDesign,
  faces,
  friendKinds,
  isPlane,
  hats,
  hatsFor,
  items,
  itemsFor,
  kindOf,
  kinds,
  svgUrl,
  thumbSvg,
} from "../objects/figure";
import {
  DrawingCanvas,
  DrawingHandle,
  Stroke,
  Tool,
} from "../components/DrawingCanvas";
import { socket, request } from "../network/socket";
import { play, setSound, soundEnabled } from "../game/sound";
type Tab = "kind" | "hat" | "face" | "item";
type Step = "stroke" | Design;
const tabs: [Tab, string, string][] = [
  ["kind", "🐾", "친구"],
  ["hat", "🎩", "모자"],
  ["face", "😊", "표정"],
  ["item", "🎈", "소품"],
];
/** Planes have no friend kinds or hats: just a face and a decoration. */
const tabsFor = (who: KindId) =>
  who === "plane"
    ? tabs
        .filter(([t]) => t === "face" || t === "item")
        .map(([t, icon, label]): [Tab, string, string] =>
          t === "item" ? [t, "🌈", "꾸미기"] : [t, icon, label],
        )
    : tabs;
/** What each tab offers for the current kind of friend (pets get neck pieces, no hairdos). */
function choicesFor(t: Tab, who: KindId): [string, string][] {
  if (t === "kind") return friendKinds.map((id) => [id, kinds[id].name]);
  if (t === "hat") return hatsFor(who).map((id) => [id, hats[id].name]);
  if (t === "item") return itemsFor(who).map((id) => [id, items[id].name]);
  return Object.entries(faces).map(([id, f]) => [id, f.name]);
}
const thumbCache = new Map<string, string>();
function thumb(t: Tab, id: string, who: KindId) {
  const key = `${t}:${id}:${t === "kind" || t === "item" ? "" : who}`;
  let url = thumbCache.get(key);
  if (!url) thumbCache.set(key, (url = svgUrl(thumbSvg(t, id, who))));
  return url;
}
const designKey = (room: string) => `swoosh-design-${room}`;
function loadDesign(room: string): Design {
  try {
    const d = JSON.parse(localStorage.getItem(designKey(room)) || "null");
    if (
      d &&
      (d.kind === undefined || d.kind in kinds) &&
      d.hat in hats &&
      d.face in faces &&
      d.item in items
    )
      return d;
  } catch {
    /* Fall back to a fresh friend. */
  }
  return defaultDesign();
}
type Keepsake = { design: Design; strokes: Stroke[]; photo: string };
const albumKey = "swoosh-album-v1";
function readAlbum(): Keepsake[] {
  try {
    const list = JSON.parse(localStorage.getItem(albumKey) || "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}
const labels = {
  find: "🔍 찾기",
  wave: "👋 인사",
  dance: "🎵 춤",
  heart: "❤️ 하트",
};
export function Draw() {
  const [policy, setPolicy] = useState<StagePolicy>("all");
  const [hasFriend, setFriend] = useState(false);
  const [album, setAlbum] = useState(readAlbum);
  const shelf = useRef<HTMLDialogElement>(null);
  const storeAlbum = (next: Keepsake[]) => {
    try {
      localStorage.setItem(albumKey, JSON.stringify(next));
      setAlbum(next);
      return true;
    } catch {
      alert("저장 공간이 부족해요. 앨범을 정리해 주세요.");
      return false;
    }
  };

  const [code, setCode] = useState(
      new URLSearchParams(location.search).get("room") ||
        sessionStorage.getItem("draw-room") ||
        "",
    ),
    [joined, setJoined] = useState(false),
    [connected, setConnected] = useState(false),
    [status, setStatus] = useState("큰 화면의 방 코드를 입력해 주세요."),
    [design, setDesignState] = useState<Design>(() => loadDesign(code)),
    [tab, setTab] = useState<Tab>("kind"),
    [tool, setTool] = useState<Tool>("fill"),
    [color, setColor] = useState(colors[0][1]),
    [width, setWidth] = useState(14),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [muted, setMuted] = useState(!soundEnabled()),
    [success, setSuccess] = useState(false),
    [stage, setStage] = useState<StageId | undefined>();
  const drawing = useRef<DrawingHandle>(null),
    pending = useRef<Artwork | null>(null),
    history = useRef<Step[]>([]),
    locked = useRef(false),
    waiter = useRef<((id: string) => void) | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const room = useRef(code);
  useEffect(() => {
    room.current = code;
  }, [code]);
  const setDesign = (next: Design, remember = true) => {
    if (remember) history.current.push(design);
    setDesignState(next);
    try {
      localStorage.setItem(designKey(room.current), JSON.stringify(next));
    } catch {
      /* Current design remains in memory. */
    }
  };
  useEffect(() => {
    const join = async () => {
      setConnected(true);
      if (!/^\d{6}$/.test(room.current)) return;
      try {
        const r = await request("join-room", { roomId: room.current });
        setJoined(r.ok);
        setPolicy(r.policy || "all");
        if (r.stage) setStage(r.stage);
        if (r.ok) {
          sessionStorage.setItem("draw-room", room.current);
          setStatus("연결됐어요! 블록 친구를 꾸며 보세요.");
        } else setStatus(r.error!);
      } catch {
        setStatus("연결을 다시 시도해 주세요.");
      }
    };
    const off = () => {
      setConnected(false);
      setFriend(false);
      setStatus("연결이 잠시 끊겼어요. 꾸민 친구는 그대로 있어요.");
    };
    const closed = () => {
      setFriend(false);
      pending.current = null;
      setJoined(false);
      setStatus("놀이방이 종료되었어요. 새 방 코드를 입력해 주세요.");
      socket.disconnect();
      socket.connect();
    };
    const shown = (p: { messageId: string }) => waiter.current?.(p.messageId);
    const forget = () => setFriend(false);
    const picked = (p: { stage: StageId }) => setStage(p?.stage);
    const displayOff = () =>
      setStatus("큰 화면이 다시 연결되기를 기다리고 있어요.");
    socket
      .on("connect", join)
      .on("disconnect", off)
      .on("room-closed", closed)
      .on("artwork-displayed", shown)
      .on("display-offline", displayOff)
      .on("stage", picked)
      .on("stage-policy", setPolicy)
      .on("reset", forget);
    socket.connect();
    return () => {
      socket
        .off("connect", join)
        .off("disconnect", off)
        .off("room-closed", closed)
        .off("artwork-displayed", shown)
        .off("display-offline", displayOff)
        .off("stage", picked)
        .off("stage-policy", setPolicy)
        .off("reset", forget);
      socket.disconnect();
      clearTimeout(timer.current);
    };
  }, []);
  async function launch() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    play("launch");
    const plane = isPlane(design);
    setStatus(
      plane
        ? "슝! 비행기가 공항으로 날아가고 있어요…"
        : "슝! 블록 친구가 날아가고 있어요…",
    );
    try {
      // Planes only fly at the airport: take the big screen there first.
      if (plane && stage !== "airport") {
        const change = await request("set-stage", { stage: "airport" });
        if (!change.ok)
          throw Error(change.error + " 그림은 그대로예요. 큰 화면에서 공항을 열어 주세요.");
        setStage("airport");
        // Give the big screen a moment to open the airport before the plane arrives.
        await new Promise((r) => setTimeout(r, 1500));
      }
      drawing.current?.save();
      pending.current ??= {
        messageId:
          crypto.randomUUID?.() ||
          Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
            b.toString(16).padStart(2, "0"),
          ).join(""),
        roomId: code,
        objectType: "figure",
        imageData: await drawing.current!.compose(),
        design,
        timestamp: Date.now(),
      };
      const a = pending.current;
      let resolveShown: (id: string) => void = () => {};
      const shown = new Promise<void>((resolve) => {
        resolveShown = (id) => {
          if (id === a.messageId) resolve();
        };
        waiter.current = resolveShown;
      });
      const r = await request("send-artwork", a);
      if (!r.ok) throw Error(r.error);
      setStatus(
        plane
          ? "서버가 받았어요. 공항에 도착하기를 기다려요…"
          : "큰 화면에 친구가 나타나길 기다려요…",
      );
      if (!r.displayed)
        await Promise.race([
          shown,
          new Promise((_, reject) => {
            timer.current = setTimeout(
              () =>
                reject(
                  Error(
                    "서버가 받았지만 큰 화면 도착은 아직 확인되지 않았어요.",
                  ),
                ),
              9000,
            );
          }),
        ]);
      clearTimeout(timer.current);
      play("bell");
      setSuccess(true);
      if (!plane) setFriend(true);
      setStatus(
        plane
          ? "짜잔! 공항에 도착했어요. 하늘에서 차례를 기다려요 ✈️"
          : `짜잔! ${stageNames[stage || "station"]} 도착! ${vehicles[stage || "station"]} 타러 가요!`,
      );
      drawing.current!.clear();
      history.current = [];
      setDesign(defaultDesign(design.kind), false);
      pending.current = null;
      setReady(false);
      timer.current = setTimeout(() => setSuccess(false), 1200);
    } catch (e) {
      setStatus(
        (e as Error).message +
          (pending.current ? " 준비되면 다시 위로 휙 밀어 주세요." : ""),
      );
    } finally {
      waiter.current = null;
      locked.current = false;
      setBusy(false);
    }
  }
  async function joinManual() {
    room.current = code;
    try {
      const r = await request("join-room", { roomId: code });
      if (!r.ok) throw Error(r.error);
      if (pending.current?.roomId !== code) pending.current = null;
      sessionStorage.setItem("draw-room", code);
      setDesignState(loadDesign(code));
      setPolicy(r.policy || "all");
      if (r.stage) setStage(r.stage);
      setJoined(true);
      setStatus("연결됐어요! 블록 친구를 꾸며 보세요.");
    } catch (e) {
      setStatus((e as Error).message);
    }
  }
  const locked_ = busy || !!pending.current;
  const destinations: StageId[] = isPlane(design) ? ["airport"] : stageIds;
  // A plane has no friend-kind or hat tab: fall back to its faces.
  const shownTab: Tab =
    isPlane(design) && (tab === "kind" || tab === "hat") ? "face" : tab;
  /** Switch between dressing up a friend and painting a plane. */
  function pickMode(plane: boolean) {
    if (isPlane(design) === plane) return;
    setDesign(defaultDesign(plane ? "plane" : "person"));
    setTab(plane ? "face" : "kind");
    setTool("fill");
    setReady(false);
    play("boing");
  }
  function choose(t: Tab, id: string) {
    if (t === "kind") {
      if (kindOf(design) === id) return;
      // A new kind of friend starts with fresh colours and fitting accessories.
      setDesign({ ...defaultDesign(id as KindId), face: design.face });
      setReady(false);
      play("boing");
      return;
    }
    const next = { ...design, fills: { ...design.fills } };
    if (t === "hat") {
      next.hat = id as HatId;
      delete next.fills.hat;
      delete next.fills.hatTrim;
    } else if (t === "item") {
      next.item = id as ItemId;
      delete next.fills.item;
      delete next.fills.itemTrim;
    } else next.face = id as FaceId;
    setDesign(next);
    setReady(false);
    play();
  }
  function fill(r: Region) {
    if (design.fills[r] === color) return;
    setDesign({ ...design, fills: { ...design.fills, [r]: color } });
    play("fill");
  }
  function undo() {
    const step = history.current.pop();
    if (!step) return;
    if (step === "stroke") drawing.current?.undo();
    else setDesign(step, false);
  }
  const toolButton = (t: Tool, icon: string, label: string) => (
    <button
      aria-label={label}
      aria-pressed={tool === t}
      className={tool === t ? "on" : ""}
      disabled={locked_}
      onClick={() => {
        setTool(t);
        setReady(false);
        play();
      }}
    >
      <span>{icon}</span>
      <small>{label}</small>
    </button>
  );
  return (
    <main className="draw-page">
      <header className="app-header">
        <a className="brand" href="/">
          <span className="brand-brick" aria-hidden="true" />
          슝슝 <span>블록 기차역</span>
        </a>
        <div className="room-status">
          <i className={connected ? "online" : ""} />
          {joined ? `놀이방 ${code}` : "함께 놀아요"}
        </div>
        <button
          className="sound-toggle"
          aria-label="효과음 전환"
          onClick={() => {
            setMuted(!muted);
            setSound(muted);
          }}
        >
          {muted ? "🔇" : "🔊"}
        </button>
      </header>
      {!joined ? (
        <section className="join-card">
          <div className="join-train" aria-hidden="true">
            🚂
          </div>
          <h1>어느 놀이방으로 갈까요?</h1>
          <p>
            PC나 TV에서 <a href="/display">큰 화면</a>을 열고
            <br />
            보이는 6자리 코드를 입력해 주세요.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void joinManual();
            }}
          >
            <input
              aria-label="방 코드"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              placeholder="000000"
            />
            <button
              className="brick-button primary"
              disabled={!connected || code.length !== 6}
            >
              출발! →
            </button>
          </form>
          <p role="status">{status}</p>
        </section>
      ) : (
        <div className={"studio " + (success ? "launched" : "")}>
          <div className="studio-head">
            <h1 className="studio-title">
              나만의 <b>{isPlane(design) ? "비행기" : "블록 친구"}</b>를{" "}
              {isPlane(design) ? "칠해요" : "꾸며요"}!
            </h1>
            <div className="mode-pick" role="group" aria-label="무엇을 만들까요">
              {(
                [
                  [false, "🧒", "블록 친구"],
                  [true, "✈️", "비행기"],
                ] as const
              ).map(([plane, icon, label]) => (
                <button
                  key={label}
                  aria-pressed={isPlane(design) === plane}
                  className={isPlane(design) === plane ? "on" : ""}
                  disabled={locked_}
                  onClick={() => pickMode(plane)}
                >
                  <span aria-hidden="true">{icon}</span> {label}
                </button>
              ))}
            </div>
          </div>
          <section className="dress-up" aria-label="꾸미기">
            <div className="dress-tabs" role="tablist">
              {tabsFor(kindOf(design)).map(([t, icon, label]) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={shownTab === t}
                  className={shownTab === t ? "on" : ""}
                  onClick={() => setTab(t)}
                >
                  <span aria-hidden="true">{icon}</span> {label}
                </button>
              ))}
            </div>
            <div className="dress-options">
              {choicesFor(shownTab, kindOf(design)).map(([id, name]) => {
                const on =
                  (shownTab === "kind" ? kindOf(design) : design[shownTab]) === id;
                return (
                  <button
                    key={id}
                    aria-label={name}
                    aria-pressed={on}
                    className={on ? "on" : ""}
                    disabled={locked_}
                    onClick={() => choose(shownTab, id)}
                  >
                    {id === "none" ? (
                      <span className="none-mark">✕</span>
                    ) : (
                      <img src={thumb(shownTab, id, kindOf(design))} alt="" />
                    )}
                    <small>{name}</small>
                  </button>
                );
              })}
            </div>
          </section>
          <aside className="tool-panel">
            {toolButton("fill", "🪣", "색칠하기")}
            {toolButton("pen", "✏️", "그리기")}
            {toolButton("erase", "🧽", "지우개")}
            <button
              aria-label="펜 굵기 변경"
              disabled={locked_ || tool === "fill"}
              aria-pressed={width === 28}
              onClick={() => setWidth(width === 14 ? 28 : 14)}
            >
              <span>{width === 14 ? "●" : "⬤"}</span>
              <small>{width === 14 ? "가는 펜" : "굵은 펜"}</small>
            </button>
            <button aria-label="실행 취소" disabled={locked_} onClick={undo}>
              <span>↶</span>
              <small>되돌리기</small>
            </button>
            <button
              className="clear-tool"
              disabled={locked_}
              aria-label="전체 지우기"
              onClick={() => {
                if (!confirm("처음부터 다시 꾸밀까요?")) return;
                drawing.current?.clear();
                history.current = [];
                setDesign(defaultDesign(design.kind), false);
              }}
            >
              <span>♻️</span>
              <small>처음부터</small>
            </button>
          </aside>
          <div className="canvas-area" inert={busy}>
            {success && (
              <div className="launch-confetti" aria-hidden="true">
                ✦　✧　✦
                <br />
                　✳　✧
              </div>
            )}
            <DrawingCanvas
              ref={drawing}
              design={design}
              tool={tool}
              color={color}
              width={width}
              ready={ready || !!pending.current}
              flying={busy}
              canCancel={!pending.current}
              onSwipe={() => void launch()}
              onCancel={() => setReady(false)}
              onFill={fill}
              onStroke={() => history.current.push("stroke")}
              roomId={code}
            />
          </div>
          <p className="tool-tip">
            {ready || pending.current
              ? isPlane(design)
                ? "🚀 도화지를 위로 휙! 밀면 공항으로 날아가요"
                : `🚀 도화지를 위로 휙! ${stageNames[stage || "station"]} 출발!`
              : tool === "fill"
                ? isPlane(design)
                  ? "🪣 색을 고르고 몸통 · 날개 · 꼬리 · 엔진을 톡! 눌러 칠해요"
                  : design.kind
                    ? "🪣 색을 고르고 귀 · 몸 · 꼬리를 톡! 눌러 칠해요"
                    : "🪣 색을 고르고 옷 · 모자 · 다리를 톡! 눌러 칠해요"
                : isPlane(design)
                  ? "✏️ 손가락으로 무늬를 그려요. 비행기 밖은 칠해지지 않아요"
                  : "✏️ 손가락으로 무늬를 그려요. 친구 밖은 칠해지지 않아요"}
          </p>
          <div className="color-palette" aria-label="색상">
            {colors.map(([name, c]) => (
              <button
                key={c}
                aria-label={name}
                aria-pressed={color === c}
                className={color === c ? "chosen" : ""}
                style={{ background: c }}
                disabled={locked_}
                onClick={() => {
                  setColor(c);
                  if (tool === "erase") setTool("pen");
                  play();
                }}
              />
            ))}
          </div>
          <div className="dest-pick" role="group" aria-label="보낼 곳">
            <span>
              {isPlane(design)
                ? policy !== "all" && stage !== "airport"
                  ? "🔒 큰 화면에서 공항을 열어 주세요"
                  : "비행기는 공항으로 날아가요!"
                : policy === "all" ? "어디로 보낼까요?" : "🔒 보호자가 정한 장소"}
            </span>
            {destinations.map((id) => (
              <button
                key={id}
                disabled={policy !== "all" || busy}
                aria-pressed={stage === id}
                className={stage === id ? "on" : ""}
                onClick={() => {
                  play();
                  void request("set-stage", { stage: id })
                    .then((r) => {
                      if (!r.ok) setStatus(r.error!);
                    })
                    .catch(() => setStatus("연결을 확인해 주세요."));
                }}
              >
                {stageNames[id]}
              </button>
            ))}
          </div>
          <div className="launch-row">
            <button
              className="mini"
              disabled={locked_}
              onClick={async () => {
                if (!drawing.current || album.length >= 12)
                  return alert("앨범에서 한 자리를 비워 주세요.");
                const item = {
                  design,
                  strokes: drawing.current.strokes(),
                  photo: await drawing.current.compose(),
                };
                if (storeAlbum([item, ...album]))
                  setStatus("이 기기의 앨범에 저장했어요!");
              }}
            >
              💾 저장
            </button>
            <button
              className="mini"
              disabled={locked_}
              onClick={() => shelf.current?.showModal()}
            >
              📚 앨범
            </button>
            <dialog className="album" ref={shelf}>
              <button className="mini" onClick={() => shelf.current?.close()}>
                닫기
              </button>
              <h2>내 친구 앨범 · {album.length}/12</h2>
              <p>이 기기에 저장돼요. 친구를 누르면 다시 꾸밀 수 있어요.</p>
              <div>
                {album.map((item, i) => (
                  <section key={i}>
                    <button
                      onClick={() => {
                        if (!confirm("지금 꾸미던 친구 대신 불러올까요?"))
                          return;
                        setDesign(item.design, false);
                        drawing.current?.restore(item.strokes);
                        history.current = item.strokes.map(() => "stroke");
                        setReady(false);
                        shelf.current?.close();
                      }}
                    >
                      <img src={item.photo} alt={`친구 ${i + 1} 불러오기`} />
                    </button>
                    <a href={item.photo} download="friend.png">
                      그림 저장
                    </a>
                    <button
                      className="mini"
                      onClick={() => {
                        if (confirm("앨범에서 지울까요?"))
                          storeAlbum(album.filter((_, j) => j !== i));
                      }}
                    >
                      삭제
                    </button>
                  </section>
                ))}
              </div>
            </dialog>
            <button
              className={"brick-button " + (ready ? "soft" : "primary")}
              disabled={locked_}
              onClick={() => {
                setReady(!ready);
                play();
              }}
            >
              {ready ? "↩ 더 꾸미기" : "✓ 다 만들었어요"}
            </button>
          </div>
          <div className="draw-status">
            <p role="status">{status}</p>
            {hasFriend && !isPlane(design) && (
              <div className="remote" aria-label="방금 보낸 친구">
                {actions.map((action) => (
                  <button
                    key={action}
                    className="mini"
                    disabled={busy}
                    onClick={() =>
                      void request("friend-action", { action })
                        .then((r) => {
                          if (!r.ok) setStatus(r.error!);
                        })
                        .catch(() => setStatus("다시 연결해 주세요."))
                    }
                  >
                    {labels[action]}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

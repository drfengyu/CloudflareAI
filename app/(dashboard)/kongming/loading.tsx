export default function KongmingLoading() {
  return (
    <div
      style={{
        minHeight: "70vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 14,
        color: "#e7d7ae",
        background: "#0c0a08",
      }}
    >
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 14,
          display: "grid",
          placeItems: "center",
          fontSize: 28,
          fontWeight: 700,
          color: "#f5deb0",
          border: "1px solid rgba(214,176,104,.55)",
          background: "linear-gradient(160deg,#2b2115,#120d09)",
        }}
      >
        孔
      </div>
      <p style={{ margin: 0, fontSize: 14, letterSpacing: ".08em" }}>正在展开舆图……</p>
    </div>
  );
}
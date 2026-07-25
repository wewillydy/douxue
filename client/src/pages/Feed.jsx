import { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";

const DIFFICULTY_MAP = { beginner: "初级", intermediate: "中级", advanced: "高级" };
const DIFFICULTY_CLASS = { beginner: "diff-beginner", intermediate: "diff-intermediate", advanced: "diff-advanced" };

export default function Feed() {
  const [links, setLinks] = useState([]);
  const [tags, setTags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTag, setActiveTag] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([api.getFeed(), api.getTags()]).then(([feedData, tagsData]) => {
      if (feedData.links) setLinks(feedData.links);
      if (tagsData.tags) setTags(tagsData.tags);
      setLoading(false);
    });
  }, []);

  // Filter links by tag
  const filteredLinks = useMemo(() => {
    if (!activeTag) return links;
    return links.filter((link) =>
      link.tags && link.tags.some((t) => t.id === activeTag || t.parent_id === activeTag)
    );
  }, [links, activeTag]);

  // Get difficulty from link tags
  function getDifficulty(link) {
    if (!link.tags) return null;
    const diffTag = link.tags.find((t) => t.category === "difficulty" || t.name === "初级" || t.name === "中级" || t.name === "高级");
    if (diffTag) return diffTag.name;
    // fallback: check for known difficulty names
    const known = link.tags.find((t) => ["初级", "中级", "高级", "beginner", "intermediate", "advanced"].includes(t.name));
    return known ? known.name : null;
  }

  function formatDuration(seconds) {
    if (!seconds) return "";
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return m + ":" + String(s).padStart(2, "0");
  }

  if (loading) {
    return <div className="feed-loading">加载中...</div>;
  }

  if (links.length === 0) {
    return (
      <div style={{ position: "relative", height: "100vh", background: "#000" }}>
        <div className="topnav">
          <div className="topnav-inner">
            <div className="logo" onClick={() => navigate("/")}>豆<span>学</span></div>
            <nav>
              <a className="active">全部课程</a>
              <a onClick={() => navigate("/profile")}>我的收藏</a>
              <a onClick={() => navigate("/profile")}>已斩杀</a>
            </nav>
            <div className="topnav-actions">
              <button className="btn btn-sm btn-secondary" onClick={() => navigate("/admin")}>管理</button>
              <button className="btn btn-sm btn-secondary" onClick={() => { localStorage.removeItem("token"); localStorage.removeItem("user"); navigate("/login"); }}>退出</button>
            </div>
          </div>
        </div>
        <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", color: "#fff", gap: 16 }}>
          <p style={{ fontSize: 18 }}>还没有学习视频</p>
          <button className="btn btn-primary" onClick={() => navigate("/admin")}>去管理端添加</button>
        </div>
      </div>
    );
  }

  return (
    <div className="feed-list-page">
      {/* Top Navigation */}
      <div className="topnav">
        <div className="topnav-inner container">
          <div className="logo" onClick={() => navigate("/")}>豆<span>学</span></div>
          <nav>
            <a className={`${!activeTag ? "active" : ""}`} onClick={() => setActiveTag(null)}>全部课程</a>
            <a onClick={() => navigate("/profile")}>我的收藏</a>
            <a onClick={() => navigate("/profile")}>已斩杀</a>
          </nav>
          <div className="topnav-actions">
            <button className="btn btn-sm btn-secondary" onClick={() => navigate("/admin")}>管理</button>
            <button className="btn btn-sm btn-secondary" onClick={() => { localStorage.removeItem("token"); localStorage.removeItem("user"); navigate("/login"); }}>退出</button>
          </div>
        </div>
      </div>

      {/* Hero Section */}
      <section className="hero">
        <div className="container">
          <h1 className="hero-title">
            全部课程
            <span className="hero-count">{filteredLinks.length} 个视频</span>
          </h1>
          <p className="hero-desc">
            系统化学习路径，从入门到精通，每一步都扎实。
          </p>

          {/* Tag Filters */}
          {tags.length > 0 && (
            <div className="tag-filters">
              <button
                className={`tag-filter ${!activeTag ? "active" : ""}`}
                onClick={() => setActiveTag(null)}
              >
                全部
              </button>
              {tags.filter((t) => !t.parent_id).slice(0, 8).map((tag) => (
                <button
                  key={tag.id}
                  className={`tag-filter ${activeTag === tag.id ? "active" : ""}`}
                  onClick={() => setActiveTag(activeTag === tag.id ? null : tag.id)}
                >
                  {tag.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Video Grid */}
      <section className="feed-section">
        <div className="container">
          <div className="feed-grid">
            {filteredLinks.map((link) => {
              const difficulty = getDifficulty(link);
              const diffLabel = DIFFICULTY_MAP[difficulty] || difficulty;
              return (
                <a
                  key={link.id}
                  className="feed-card"
                  onClick={(e) => { e.preventDefault(); navigate("/play/" + link.id); }}
                  href={"/play/" + link.id}
                >
                  <div className="feed-card-cover">
                    {link.cover_url ? (
                      <img src={link.cover_url} alt={link.title} loading="lazy" />
                    ) : (
                      <div className="feed-card-placeholder">
                        <svg width="40" height="40" viewBox="0 0 24 24" fill="rgba(255,255,255,0.25)">
                          <polygon points="8,5 19,12 8,19" />
                        </svg>
                      </div>
                    )}
                    {/* Status badge */}
                    <span className="badge-status badge-done">已完成</span>
                    <div className="feed-card-play-overlay">
                      <div className="feed-card-play-icon">
                        <svg viewBox="0 0 24 24" fill="currentColor">
                          <polygon points="8,5 19,12 8,19" />
                        </svg>
                      </div>
                    </div>
                    {link.duration && (
                      <span className="feed-card-duration">{formatDuration(link.duration)}</span>
                    )}
                  </div>
                  <div className="feed-card-body">
                    <h3 className="feed-card-title" title={link.title}>
                      {link.title || "无标题"}
                    </h3>
                    <div className="feed-card-meta">
                      <span className="feed-card-instructor">
                        {link.author || "未知作者"}
                      </span>
                      {diffLabel && (
                        <span className={`difficulty-tag ${DIFFICULTY_CLASS[difficulty] || "diff-beginner"}`}>
                          {diffLabel}
                        </span>
                      )}
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="pagefoot">
        <div className="container">
          <span>&copy; 豆学 &middot; 2026</span>
          <span className="pagefoot-muted">学无止境 &middot; contact@douxue.com</span>
        </div>
      </footer>
    </div>
  );
}

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api';

/* ==================== 级联标签选择器组件 ==================== */
function Cascader({ allTags, selected, onChange, label }) {
  const stages = allTags.filter(t => t.category === 'stage');
  const subjects = allTags.filter(t => t.category === 'subject');

  const [selStage, setSelStage] = useState('');
  const [selSubject, setSelSubject] = useState('');
  const [selDim, setSelDim] = useState('');

  const grades = selStage ? allTags.filter(t => t.category === 'grade' && t.parent_id === parseInt(selStage)) : [];
  const dims = selSubject ? allTags.filter(t => t.category === 'dimension' && t.parent_id === parseInt(selSubject)) : [];
  const points = selDim ? allTags.filter(t => t.category === 'point' && t.parent_id === parseInt(selDim)) : [];

  function handleTagClick(tag, setter) {
    onChange(tag.id);
    setter(prev => prev === String(tag.id) ? '' : String(tag.id));
  }

  return (
    <div style={{ marginBottom: 12 }}>
      {label && <div style={{ fontSize: 13, color: '#999', marginBottom: 8 }}>{label}</div>}

      {/* 阶段 */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <span style={{ fontSize: 12, color: '#666', minWidth: 48, paddingTop: 5 }}>阶段</span>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {stages.map(t => (
            <button key={t.id} onClick={() => handleTagClick(t, setSelStage)}
              style={tagBtnStyle(selected.includes(t.id) || selStage === String(t.id))}>{t.name}</button>
          ))}
        </div>
      </div>

      {/* 年级 */}
      {selStage && grades.length > 0 && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <span style={{ fontSize: 12, color: '#666', minWidth: 48, paddingTop: 5 }}>年级</span>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {grades.map(t => (
              <button key={t.id} onClick={() => onChange(t.id)}
                style={tagBtnStyle(selected.includes(t.id))}>{t.name}</button>
            ))}
          </div>
        </div>
      )}

      {/* 科目 */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <span style={{ fontSize: 12, color: '#666', minWidth: 48, paddingTop: 5 }}>科目</span>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {subjects.map(t => (
            <button key={t.id} onClick={() => handleTagClick(t, setSelSubject)}
              style={tagBtnStyle(selected.includes(t.id) || selSubject === String(t.id))}>{t.name}</button>
          ))}
        </div>
      </div>

      {/* 维度 */}
      {selSubject && dims.length > 0 && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <span style={{ fontSize: 12, color: '#666', minWidth: 48, paddingTop: 5 }}>维度</span>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {dims.map(t => (
              <button key={t.id} onClick={() => handleTagClick(t, setSelDim)}
                style={tagBtnStyle(selected.includes(t.id) || selDim === String(t.id))}>{t.name}</button>
            ))}
          </div>
        </div>
      )}

      {/* 知识点 */}
      {selDim && points.length > 0 && (
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <span style={{ fontSize: 12, color: '#666', minWidth: 48, paddingTop: 5 }}>知识点</span>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            {points.map(t => (
              <button key={t.id} onClick={() => onChange(t.id)}
                style={tagBtnStyle(selected.includes(t.id))}>{t.name}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function tagBtnStyle(active) {
  return {
    padding: '4px 12px', borderRadius: 14, fontSize: 12, cursor: 'pointer',
    border: active ? '1px solid #FF4757' : '1px solid #333',
    background: active ? 'rgba(255,71,87,0.2)' : 'transparent',
    color: active ? '#FF4757' : '#999',
    fontWeight: active ? 600 : 400,
  };
}

/* ==================== 主页面 ==================== */
export default function LinksManage() {
  const [links, setLinks] = useState([]);
  const [allTags, setAllTags] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [shareUrl, setShareUrl] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);

  const [filterShow, setFilterShow] = useState(false);
  const [filterTags, setFilterTags] = useState([]);

  const navigate = useNavigate();

  useEffect(() => {
    api.getTags().then(d => { if (d.tags) setAllTags(d.tags); });
  }, []);

  useEffect(() => {
    setLoading(true);
    const params = { page, pageSize: 20 };
    if (filterTags.length > 0) params.tag_ids = filterTags.join(',');
    api.getLinks(params).then(d => {
      if (d.links) setLinks(d.links);
      if (d.total !== undefined) setTotal(d.total);
      setLoading(false);
    });
  }, [page, filterTags]);

  function toggleTag(id) {
    setSelectedTags(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  }

  function toggleFilterTag(id) {
    setFilterTags(prev => { const n = prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]; setPage(1); return n; });
  }

  async function handleAdd() {
    if (!shareUrl) return;
    setSaving(true);
    const data = await api.addLink(shareUrl, selectedTags);
    if (data.link) {
      setLinks(prev => [data.link, ...prev]);
      setShowAdd(false);
      setShareUrl('');
      setSelectedTags([]);
    }
    setSaving(false);
  }

  async function handleEdit() {
    setSaving(true);
    const data = await api.updateLink(editing.id, { tag_ids: selectedTags });
    if (data.link) {
      setLinks(prev => prev.map(l => l.id === editing.id ? data.link : l));
      setEditing(null);
      setSelectedTags([]);
    }
    setSaving(false);
  }

  function startEdit(link) {
    setEditing(link);
    setSelectedTags(link.tags ? link.tags.map(t => t.id) : []);
  }

  async function handleDelete(id) {
    if (!confirm('确定要删除这个链接吗？')) return;
    await api.deleteLink(id);
    setLinks(prev => prev.filter(l => l.id !== id));
  }

  function getTagPath(tagId) {
    const tag = allTags.find(t => t.id === tagId);
    if (!tag) return '';
    const parts = [tag.name];
    let parentId = tag.parent_id;
    while (parentId) {
      const parent = allTags.find(t => t.id === parentId);
      if (!parent) break;
      parts.unshift(parent.name);
      parentId = parent.parent_id;
    }
    return parts.join(' > ');
  }

  const selectedTagObjs = selectedTags.map(id => allTags.find(t => t.id === id)).filter(Boolean);
  const filterTagObjs = filterTags.map(id => allTags.find(t => t.id === id)).filter(Boolean);

  return (
    <div className="admin-layout">
      <div className="admin-sidebar">
        <div style={{ padding: '12px 24px', fontSize: 18, fontWeight: 700, marginBottom: 16 }}>
          豆<span style={{ color: '#FF4757' }}>学</span> 管理
        </div>
        <a href="#" className="active" onClick={e => { e.preventDefault(); }}>链接管理</a>
        <a href="#" onClick={e => { e.preventDefault(); navigate('/'); }}>返回刷视频</a>
      </div>

      <div className="admin-main">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h2 style={{ fontSize: 22, fontWeight: 700 }}>链接管理</h2>
          <button className="btn btn-primary" onClick={() => { setShowAdd(true); setEditing(null); setSelectedTags([]); setShareUrl(''); }}>
            + 添加链接
          </button>
        </div>

        {/* 搜索过滤 */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <button className="btn btn-sm btn-secondary" onClick={() => setFilterShow(!filterShow)} style={{ fontSize: 12 }}>
              {filterShow ? '收起过滤' : '展开过滤'} {filterTags.length > 0 ? `(${filterTags.length})` : ''}
            </button>
            {filterTagObjs.map(t => (
              <span key={t.id} style={{ background: 'rgba(255,71,87,0.15)', color: '#FF4757', padding: '2px 8px', borderRadius: 10, fontSize: 11, cursor: 'pointer' }}
                onClick={() => toggleFilterTag(t.id)}>{getTagPath(t.id)} ✕</span>
            ))}
            {filterTags.length > 0 && (
              <button className="btn btn-sm btn-secondary" onClick={() => { setFilterTags([]); setPage(1); }} style={{ fontSize: 11 }}>清除过滤</button>
            )}
            <span style={{ color: '#666', fontSize: 13, marginLeft: 'auto' }}>共 {total} 条</span>
          </div>
          {filterShow && (
            <div style={{ marginTop: 12, padding: 12, background: '#0D0D1A', borderRadius: 8, border: '1px solid #222' }}>
              <Cascader allTags={allTags} selected={filterTags} onChange={toggleFilterTag} label="选择过滤条件（可多选知识点）" />
            </div>
          )}
        </div>

        {/* 添加 / 编辑表单 */}
        {(showAdd || editing) && (
          <div style={{ background: '#1A1A2E', borderRadius: 12, padding: 24, marginBottom: 20, border: '1px solid #333' }}>
            <h3 style={{ marginBottom: 16, fontSize: 16 }}>{editing ? '编辑链接标签' : '添加新链接'}</h3>

            {!editing && (
              <div style={{ marginBottom: 12 }}>
                <label style={{ display: 'block', marginBottom: 4, fontSize: 13, color: '#999' }}>抖音分享链接 *</label>
                <input placeholder="粘贴抖音分享链接..." value={shareUrl} onChange={e => setShareUrl(e.target.value)}
                  style={{ width: '100%', padding: '10px 14px', background: '#2A2A3E', border: '1px solid #333', borderRadius: 8, color: '#fff', fontSize: 14 }} />
              </div>
            )}

            <Cascader allTags={allTags} selected={selectedTags} onChange={toggleTag} label="选择标签（任一级别均可，可多选）" />

            {selectedTagObjs.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginBottom: 12 }}>
                {selectedTagObjs.map(t => (
                  <span key={t.id} style={{ background: 'rgba(255,71,87,0.2)', color: '#FF4757', padding: '3px 6px 3px 10px', borderRadius: 12, fontSize: 11, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {getTagPath(t.id)}
                    <span onClick={(e) => { e.stopPropagation(); toggleTag(t.id); }} style={{ cursor: 'pointer', opacity: 0.7, fontSize: 14, lineHeight: 1 }}>&times;</span>
                  </span>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn btn-primary" onClick={editing ? handleEdit : handleAdd} disabled={saving || (!editing && !shareUrl)}>
                {saving ? '处理中...' : editing ? '保存修改' : '确认添加'}
              </button>
              <button className="btn btn-secondary" onClick={() => { setShowAdd(false); setEditing(null); }}>
                取消
              </button>
            </div>
          </div>
        )}

        {/* 链接列表 */}
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>加载中...</div>
        ) : links.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 60, color: '#666' }}>
            <p style={{ fontSize: 16, marginBottom: 8 }}>暂无链接</p>
            <p style={{ fontSize: 13 }}>点击"+ 添加链接"开始添加抖音视频</p>
          </div>
        ) : (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {links.map(link => {
                const isEditing = editing && editing.id === link.id;
                return (
                <div key={link.id} style={{ background: isEditing ? '#1F1F3A' : '#1A1A2E', borderRadius: 10, padding: '14px 16px', display: 'flex', gap: 12, border: isEditing ? '2px solid #FF4757' : '1px solid #222', alignItems: 'flex-start', boxShadow: isEditing ? '0 0 12px rgba(255,71,87,0.2)' : 'none' }}>
                  {link.cover_url ? <img src={link.cover_url} alt="" style={{ width: 80, height: 56, objectFit: 'cover', borderRadius: 6, flexShrink: 0 }} onError={e => e.target.style.display = 'none'} /> : null}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{link.title || '无标题'}</div>
                    <div style={{ fontSize: 12, color: '#999', marginBottom: 6 }}>@{link.author || '未知'} · {link.share_url?.slice(0, 40)}...</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                      {link.tags?.map(t => (
                        <span key={t.id} style={{ background: 'rgba(255,71,87,0.15)', color: '#FF4757', padding: '1px 8px', borderRadius: 8, fontSize: 11 }}>{getTagPath(t.id)}</span>
                      ))}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                    <button className="btn btn-sm btn-secondary" onClick={() => startEdit(link)}>编辑</button>
                    <button className="btn btn-sm btn-danger" onClick={() => handleDelete(link.id)}>删除</button>
                  </div>
                </div>
              )})}
            </div>

            {total > 20 && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 20 }}>
                <button className="btn btn-sm btn-secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>上一页</button>
                <span style={{ padding: '6px 12px', color: '#999' }}>{page} / {Math.ceil(total / 20)}</span>
                <button className="btn btn-sm btn-secondary" disabled={page >= Math.ceil(total / 20)} onClick={() => setPage(p => p + 1)}>下一页</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

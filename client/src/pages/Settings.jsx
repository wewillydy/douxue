import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';

export default function Settings() {
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('user') || '{}'));
  const [nickname, setNickname] = useState(user.nickname || '');
  const [stage, setStage] = useState(user.stage || '');
  const [grade, setGrade] = useState(user.grade || '');
  const [allTags, setAllTags] = useState([]);
  const [interests, setInterests] = useState([]);
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    api.getTags().then(data => {
      if (data.tags) setAllTags(data.tags);
    });
    api.getMe().then(data => {
      if (data.user) {
        setUser(data.user);
        setNickname(data.user.nickname || '');
        setStage(data.user.stage || '');
        setGrade(data.user.grade || '');
        if (data.user.interests) setInterests(data.user.interests.map(i => i.id));
      }
    });
  }, []);

  const stages = allTags.filter(t => t.category === 'stage');
  const grades = stage ? allTags.filter(t => t.category === 'grade' && t.parent_id === stages.find(s => s.name === stage)?.id) : [];
  const pointTags = allTags.filter(t => t.category === 'point');

  function toggleInterest(id) {
    setInterests(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]);
  }

  async function save() {
    setSaving(true);
    const data = await api.updateSettings({ nickname, stage, grade, interest_ids: interests });
    if (data.user) {
      localStorage.setItem('user', JSON.stringify(data.user));
      setUser(data.user);
    }
    setSaving(false);
    navigate('/');
  }

  return (
    <div style={{ minHeight: '100vh', background: 'linear-gradient(135deg, #1A1A2E, #16213E)', padding: '24px 16px', color: '#fff' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 32 }}>
        <button className="btn btn-sm btn-secondary" onClick={() => navigate('/')}>← 返回</button>
        <h2 style={{ fontSize: 20, fontWeight: 700 }}>个人设置</h2>
      </div>

      <div style={{ maxWidth: 480, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div>
          <label style={{ display: 'block', marginBottom: 6, fontSize: 13, color: '#999' }}>昵称</label>
          <input value={nickname} onChange={e => setNickname(e.target.value)} placeholder="你的昵称" />
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: 6, fontSize: 13, color: '#999' }}>学习阶段</label>
          <select value={stage} onChange={e => { setStage(e.target.value); setGrade(''); }}>
            <option value="">请选择</option>
            {stages.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
          </select>
        </div>

        {stage && (
          <div>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 13, color: '#999' }}>年级</label>
            <select value={grade} onChange={e => setGrade(e.target.value)}>
              <option value="">请选择</option>
              {grades.map(g => <option key={g.id} value={g.name}>{g.name}</option>)}
            </select>
          </div>
        )}

        <div>
          <label style={{ display: 'block', marginBottom: 6, fontSize: 13, color: '#999' }}>想学的知识点（可选，多选）</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxHeight: 300, overflowY: 'auto', padding: 8, background: '#1A1A2E', borderRadius: 8 }}>
            {pointTags.map(t => (
              <button
                key={t.id}
                onClick={() => toggleInterest(t.id)}
                style={{
                  padding: '4px 12px',
                  borderRadius: 14,
                  border: interests.includes(t.id) ? '1px solid #FF4757' : '1px solid #333',
                  background: interests.includes(t.id) ? 'rgba(255,71,87,0.2)' : 'transparent',
                  color: interests.includes(t.id) ? '#FF4757' : '#999',
                  fontSize: 12,
                  cursor: 'pointer'
                }}
              >{t.name}</button>
            ))}
          </div>
        </div>

        <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={save} disabled={saving}>
          {saving ? '保存中...' : '保存设置'}
        </button>
      </div>
    </div>
  );
}
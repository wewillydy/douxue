import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';

export default function Profile() {
  const [tab, setTab] = useState('likes');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [user] = useState(JSON.parse(localStorage.getItem('user') || '{}'));
  const navigate = useNavigate();

  useEffect(() => {
    setLoading(true);
    const fn = tab === 'likes' ? api.getLikes : tab === 'favorites' ? api.getFavorites : api.getConquered;
    fn().then(data => {
      setItems(data.items || []);
      setLoading(false);
    });
  }, [tab]);

  function logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
  }

  const tabs = [
    { key: 'likes', label: '❤️ 喜欢', icon: '❤️' },
    { key: 'favorites', label: '⭐ 收藏', icon: '⭐' },
    { key: 'conquered', label: '⚔️ 已斩', icon: '⚔️' },
  ];

  return (
    <div style={{ minHeight: '100vh', background: '#111', color: '#fff' }}>
      {/* Header */}
      <div style={{ padding: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #222' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-sm btn-secondary" onClick={() => navigate('/')}>← 返回</button>
          <h2 style={{ fontSize: 18, fontWeight: 700 }}>个人中心</h2>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-sm btn-secondary" onClick={() => navigate('/settings')}>设置</button>
          <button className="btn btn-sm btn-danger" onClick={logout}>退出</button>
        </div>
      </div>

      {/* User Info */}
      <div style={{ padding: '20px 16px', display: 'flex', alignItems: 'center', gap: 12, borderBottom: '1px solid #222' }}>
        <div style={{ width: 48, height: 48, borderRadius: '50%', background: '#FF4757', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 700 }}>{user.nickname?.[0] || '?'}</div>
        <div>
          <div style={{ fontWeight: 600 }}>{user.nickname || '未设置'}</div>
          <div style={{ fontSize: 12, color: '#999' }}>
            {user.stage || '未设置阶段'} {user.grade ? '· ' + user.grade : ''}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '1px solid #222' }}>
        {tabs.map(t => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            style={{
              flex: 1, padding: '12px', textAlign: 'center', fontSize: 14, border: 'none',
              background: tab === t.key ? 'rgba(255,71,87,0.1)' : 'transparent',
              color: tab === t.key ? '#FF4757' : '#999',
              borderBottom: tab === t.key ? '2px solid #FF4757' : '2px solid transparent',
              cursor: 'pointer', transition: 'all 0.2s'
            }}
          >{t.label}</button>
        ))}
      </div>

      {/* List */}
      <div style={{ padding: 12 }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>加载中...</div>
        ) : items.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#666' }}>
            {tab === 'likes' ? '还没有点赞的视频' : tab === 'favorites' ? '还没有收藏的视频' : '还没有已斩的视频'}
          </div>
        ) : (
          items.map(item => (
            <div key={item.id} style={{ padding: '12px', display: 'flex', gap: 12, borderBottom: '1px solid #1A1A1A', cursor: 'pointer' }} onClick={() => navigate('/')}>
              {item.cover_url && <img src={item.cover_url} alt="" style={{ width: 100, height: 130, objectFit: 'cover', borderRadius: 8, flexShrink: 0 }} />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.title || '无标题'}</div>
                <div style={{ fontSize: 12, color: '#999' }}>@{item.author || '未知'}</div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
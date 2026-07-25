import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';

export default function Login() {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [codeSent, setCodeSent] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function sendCode() {
    if (!/^1\d{10}$/.test(phone)) return setError('请输入正确的手机号');
    setError('');
    setLoading(true);
    try {
      await api.sendCode(phone);
      setCodeSent(true);
      setCountdown(60);
      const timer = setInterval(() => setCountdown(c => { if (c <= 1) { clearInterval(timer); return 0; } return c - 1; }), 1000);
    } catch { setError('发送失败'); }
    setLoading(false);
  }

  async function handleLogin() {
    if (!code) return setError('请输入验证码');
    setError('');
    setLoading(true);
    try {
      const data = await api.login(phone, code);
      if (data.token) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        navigate('/');
      } else {
        setError(data.error || '登录失败');
      }
    } catch { setError('网络错误'); }
    setLoading(false);
  }

  return (
    <div className="login-page">
      <div style={{ textAlign: 'center', marginBottom: 40 }}>
        <h1 style={{ fontSize: 42, fontWeight: 800, color: '#fff', letterSpacing: 2 }}>
          豆<span style={{ color: '#FF4757' }}>学</span>
        </h1>
        <p style={{ color: '#999', marginTop: 8, fontSize: 14 }}>学习版抖音 · 刷到的都是知识</p>
      </div>

      <div className="login-card">
        <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24, textAlign: 'center' }}>登录 / 注册</h2>
        {error && <div style={{ background: 'rgba(255,71,87,0.15)', color: '#FF4757', padding: '10px 14px', borderRadius: 8, marginBottom: 16, fontSize: 13 }}>{error}</div>}

        <div style={{ marginBottom: 16 }}>
          <input type="tel" maxLength={11} placeholder="手机号" value={phone} onChange={e => setPhone(e.target.value)} />
        </div>

        {codeSent && (
          <div style={{ marginBottom: 16, display: 'flex', gap: 10 }}>
            <input type="text" maxLength={4} placeholder="验证码" value={code} onChange={e => setCode(e.target.value)} style={{ flex: 1 }} />
          </div>
        )}

        {!codeSent ? (
          <button className="btn btn-primary" style={{ width: '100%' }} onClick={sendCode} disabled={loading}>
            {loading ? '发送中...' : '获取验证码'}
          </button>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button className="btn btn-primary" style={{ width: '100%' }} onClick={handleLogin} disabled={loading}>
              {loading ? '登录中...' : '登录'}
            </button>
            <button className="btn btn-secondary" style={{ width: '100%' }} onClick={() => { setCodeSent(false); setCountdown(0); }} disabled={countdown > 0}>
              {countdown > 0 ? countdown + 's后重发' : '重新发送'}
            </button>
          </div>
        )}

        <p style={{ color: '#666', fontSize: 12, textAlign: 'center', marginTop: 20 }}>未注册手机号将自动注册 · 开发环境验证码：1234</p>
      </div>
    </div>
  );
}
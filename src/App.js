import React, { useState, useEffect, useCallback } from 'react';
import { SketchPicker } from 'react-color';
import axios from 'axios';
import './index.css';

// 🌐 백엔드 API 기본 URL (포트 8080)
const API_URL = 'http://localhost:8081/api';

function App() {
    // 🎨 상태 관리
    const [colorHexCode, setColorHexCode] = useState('#000000');
    const [paletteName, setPaletteName] = useState('');
    const [savedPalettes, setSavedPalettes] = useState([]);

    // 🛡️ 인증 상태
    const [isLoggedIn, setIsLoggedIn] = useState(false);
    const [jwtToken, setJwtToken] = useState(null);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [isRegistering, setIsRegistering] = useState(false);

    // -------------------------------------------------------------
    // 🧮 0. 색상 변환 및 복사 유틸리티 함수 (새로 추가됨)
    // -------------------------------------------------------------

    // 1) Hex -> RGB 변환 함수
    const hexToRgb = (hex) => {
        let c = hex.substring(1).split('');
        if (c.length === 3) {
            c = [c[0], c[0], c[1], c[1], c[2], c[2]];
        }
        c = '0x' + c.join('');
        return `rgb(${(c >> 16) & 255}, ${(c >> 8) & 255}, ${c & 255})`;
    };

    // 2) Hex -> HSL 변환 함수
    const hexToHsl = (hex) => {
        let c = hex.substring(1).split('');
        if (c.length === 3) {
            c = [c[0], c[0], c[1], c[1], c[2], c[2]];
        }
        c = '0x' + c.join('');
        let r = ((c >> 16) & 255) / 255;
        let g = ((c >> 8) & 255) / 255;
        let b = (c & 255) / 255;

        let cmin = Math.min(r, g, b),
            cmax = Math.max(r, g, b),
            delta = cmax - cmin,
            h = 0,
            s = 0,
            l = 0;

        if (delta === 0) h = 0;
        else if (cmax === r) h = ((g - b) / delta) % 6;
        else if (cmax === g) h = (b - r) / delta + 2;
        else h = (r - g) / delta + 4;

        h = Math.round(h * 60);
        if (h < 0) h += 360;
        l = (cmax + cmin) / 2;
        s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
        s = +(s * 100).toFixed(1);
        l = +(l * 100).toFixed(1);

        return `hsl(${h}, ${s}%, ${l}%)`;
    };

    // 3) 클립보드 복사 함수
    const handleCopy = (text) => {
        navigator.clipboard.writeText(text).then(() => {
            alert(`클립보드에 복사되었습니다: ${text}`);
        }).catch(err => {
            console.error('복사 실패:', err);
        });
    };

    // -------------------------------------------------------------
    // 🚪 1. 로그아웃 처리
    // -------------------------------------------------------------
    const handleLogout = useCallback(() => { 
        localStorage.removeItem('jwtToken');
        localStorage.removeItem('username');
        setJwtToken(null);
        setUsername('');
        setIsLoggedIn(false);
        setSavedPalettes([]); 
        alert('로그아웃 되었습니다.');
    }, []);

    // -------------------------------------------------------------
    // 🌟 2. 데이터 조회 함수 (READ)
    // -------------------------------------------------------------
    const fetchPalettes = useCallback(async (token = jwtToken) => {
        if (!token) return;

        try {
            const response = await axios.get(`${API_URL}/palettes`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setSavedPalettes(response.data);
        } catch (error) {
            console.error('팔레트 목록 불러오기 실패:', error);
            if (error.response && error.response.status === 401) {
                handleLogout(); 
            }
        }
    }, [jwtToken, handleLogout]);

    // -------------------------------------------------------------
    // 🌟 3. 토큰 로드
    // -------------------------------------------------------------
    useEffect(() => {
        const token = localStorage.getItem('jwtToken');
        const storedUsername = localStorage.getItem('username');
        if (token && storedUsername) {
            setJwtToken(token);
            setUsername(storedUsername);
            setIsLoggedIn(true);
            fetchPalettes(token);
        }
    }, [fetchPalettes]);

    // -------------------------------------------------------------
    // 📝 4. 회원가입 처리
    // -------------------------------------------------------------
    const handleRegister = async () => {
        try {
            await axios.post(`${API_URL}/auth/signup`, {
                username: username,
                password: password,
            });
            alert('회원가입 성공! 이제 로그인해주세요.');
            setIsRegistering(false); 
            setPassword('');
        } catch (error) {
            console.error('회원가입 실패:', error);
            let errorMessage = '회원가입 실패: 서버 오류가 발생했습니다.';
            if (error.response && (error.response.status === 400 || error.response.status === 409)) {
                errorMessage = '회원가입 실패: 이미 존재하는 사용자 이름입니다.';
            }
            alert(errorMessage);
        }
    };

    // -------------------------------------------------------------
    // 🔑 5. 로그인 처리
    // -------------------------------------------------------------
    const handleLogin = async () => {
        try {
            const response = await axios.post(`${API_URL}/auth/signin`, {
                username: username,
                password: password,
            });

            const { jwt, username: loggedInUsername } = response.data;
            localStorage.setItem('jwtToken', jwt);
            localStorage.setItem('username', loggedInUsername);
            
            setJwtToken(jwt);
            setUsername(loggedInUsername);
            setIsLoggedIn(true);
            setPassword('');
            alert(`로그인 성공! 환영합니다, ${loggedInUsername}님.`);
            fetchPalettes(jwt); 
        } catch (error) {
            console.error('로그인 실패:', error);
            alert('로그인 실패: 아이디 또는 비밀번호를 확인해주세요.');
        }
    };

    // -------------------------------------------------------------
    // 🌟 6. 저장 버튼 클릭 함수 (CREATE)
    // -------------------------------------------------------------
    const handleSave = async () => {
        if (!paletteName || !jwtToken) {
            alert('로그인하거나 팔레트 이름을 입력해주세요.');
            return;
        }

        const dataToSave = {
            name: paletteName,
            hexCode: colorHexCode.toUpperCase()
        };

        try {
            await axios.post(`${API_URL}/palettes`, dataToSave, {
                headers: { Authorization: `Bearer ${jwtToken}` }
            });

            alert(`팔레트 "${paletteName}" 저장 성공!`);
            setPaletteName('');
            fetchPalettes();
        } catch (error) {
            console.error('저장 실패:', error);
            alert('저장 실패! 서버 또는 권한을 확인해주세요.');
        }
    };

    // -------------------------------------------------------------
    // 🗑️ 7. 삭제 버튼 클릭 함수 (DELETE)
    // -------------------------------------------------------------
    const handleDelete = async (id) => {
        if (!window.confirm("정말 이 팔레트를 삭제하시겠습니까?")) return;

        try {
            await axios.delete(`${API_URL}/palettes/${id}`, {
                headers: { Authorization: `Bearer ${jwtToken}` }
            });
            setSavedPalettes(savedPalettes.filter(palette => palette.id !== id));
            alert("삭제되었습니다!");
        } catch (error) {
            console.error("삭제 실패:", error);
            alert("삭제 실패! 서버 코드를 확인해주세요.");
        }
    };

    // -------------------------------------------------------------
    // 🎨 유틸리티: 글자색 반전 함수
    // -------------------------------------------------------------
    const getTextColor = (hex) => {
        if (!hex) return '#FFFFFF';
        const r = parseInt(hex.substring(1, 3), 16);
        const g = parseInt(hex.substring(3, 5), 16);
        const b = parseInt(hex.substring(5, 7), 16);
        const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
        return (yiq >= 128) ? '#000000' : '#FFFFFF';
    };

    // -------------------------------------------------------------
    // 🎨 UI 컴포넌트들
    // -------------------------------------------------------------
    
    // 🔑 로그인/회원가입 폼 UI
    const AuthForm = () => (
        <div style={{ maxWidth: '400px', margin: '100px auto', padding: '30px', border: '1px solid #ccc', borderRadius: '8px', textAlign: 'center' }}>
            <h2>{isRegistering ? '회원가입' : '로그인'}</h2>
            <input
                type="text"
                placeholder="사용자 이름 (ID)"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                style={{ padding: '10px', margin: '10px 0', width: '90%' }}
            />
            <input
                type="password"
                placeholder="비밀번호"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{ padding: '10px', margin: '10px 0', width: '90%' }}
            />
            {isRegistering ? (
                <>
                    <button onClick={handleRegister} style={{ padding: '10px 20px', backgroundColor: '#28a745', color: 'white', border: 'none', cursor: 'pointer', margin: '10px' }}>
                        회원가입 완료
                    </button>
                    <button onClick={() => setIsRegistering(false)} style={{ padding: '10px 20px', backgroundColor: '#6c757d', color: 'white', border: 'none', cursor: 'pointer', margin: '10px' }}>
                        로그인으로
                    </button>
                </>
            ) : (
                <>
                    <button onClick={handleLogin} style={{ padding: '10px 20px', backgroundColor: '#007bff', color: 'white', border: 'none', cursor: 'pointer', margin: '10px' }}>
                        로그인
                    </button>
                    <button onClick={() => setIsRegistering(true)} style={{ padding: '10px 20px', backgroundColor: '#ffc107', color: 'black', border: 'none', cursor: 'pointer', margin: '10px' }}>
                        회원가입
                    </button>
                </>
            )}
        </div>
    );

    // 🎨 메인 화면 UI
    const MainUI = () => (
        <>
            <div style={{ display: 'flex', justifyContent: 'flex-end', width: '90vw', margin: '10px auto' }}>
                <span style={{ marginRight: '15px', fontWeight: 'bold' }}>환영합니다, {username}님!</span>
                <button onClick={handleLogout} style={{ padding: '5px 10px', backgroundColor: '#dc3545', color: 'white', border: 'none', cursor: 'pointer' }}>
                    로그아웃
                </button>
            </div>

            <h1 style={{ fontSize: '25px', color: '#000000', textAlign: 'center', marginTop: '-40px' }}>
                색깔 헥스 코드 변환기
            </h1>

            <div style={{ width: '90vw', margin: '0 auto', display: 'flex', justifyContent: 'center', alignItems: 'flex-start', marginBottom: '40px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', margin: '0 auto', width: 'fit-content' }}>
                    
                    {/* 컬러 피커 영역 */}
                    <div style={{ marginRight: '50px', textAlign: 'center' }}> 
                        <SketchPicker
                            color={colorHexCode}
                            width="650px"
                            onChange={e => setColorHexCode(e.hex)} 
                        />
                    </div>
                    
                    {/* 선택 색상 정보 및 시각화 (여기가 업데이트되었습니다!) */}
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center'}}>
                        
                        {/* 1. 색상 박스 (클릭 시 복사) */}
                        <div 
                            onClick={() => handleCopy(colorHexCode)}
                            title="클릭해서 Hex 코드 복사"
                            style={{ 
                                width: '180px', height: '450px', backgroundColor: colorHexCode, border: '1px solid #ccc',
                                display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center',
                                textAlign: 'center', fontSize: '18px', fontWeight: 'bold', color: getTextColor(colorHexCode),
                                transition: 'background-color 0.3s', cursor: 'pointer', // 마우스 포인터 추가
                                marginBottom: '15px'
                            }}
                        >
                            {colorHexCode.toUpperCase()}
                            <br/>
                            <span style={{fontSize: '12px', fontWeight: 'normal'}}>(클릭해서 복사)</span>
                        </div>

                        {/* 2. RGB / HSL 정보 표시창 (클릭 시 복사) */}
                        <div style={{ 
                            border: '1px solid #ddd', padding: '15px', borderRadius: '8px', 
                            width: '200px', textAlign: 'left', backgroundColor: '#f9f9f9' 
                        }}>
                            <div 
                                onClick={() => handleCopy(hexToRgb(colorHexCode))} 
                                style={{ marginBottom: '8px', cursor: 'pointer' }}
                                title="클릭해서 RGB 복사"
                            >
                                <strong>RGB:</strong> <br/> {hexToRgb(colorHexCode)}
                            </div>
                            <div 
                                onClick={() => handleCopy(hexToHsl(colorHexCode))} 
                                style={{ cursor: 'pointer' }}
                                title="클릭해서 HSL 복사"
                            >
                                <strong>HSL:</strong> <br/> {hexToHsl(colorHexCode)}
                            </div>
                        </div>

                    </div>
                </div>
            </div>
            
            <hr style={{ width: '90vw', marginTop: '40px' }} />

            {/* 팔레트 저장 입력 UI */}
            <div style={{ marginTop: '20px', marginBottom: '40px', width: '90vw', textAlign: 'center' }}>
                <input
                    type="text"
                    placeholder="저장할 팔레트 이름 입력"
                    value={paletteName}
                    onChange={(e) => setPaletteName(e.target.value)}
                    style={{ padding: '8px', marginRight: '10px' }}
                />
                <button onClick={handleSave} style={{ padding: '8px 15px', backgroundColor: '#4CAF50', color: 'white', border: 'none', cursor: 'pointer' }}>
                    팔레트 저장
                </button>
            </div>
            
            <hr style={{ width: '90vw' }} />

            {/* 저장된 팔레트 목록 UI (여기도 클릭하면 복사되게 해두었습니다!) */}
            <h2>{username}님의 저장된 팔레트 목록</h2>
            <ul style={{ listStyleType: 'none', padding: 0, width: '90vw', textAlign: 'center' }}>
                {savedPalettes.map((palette) => (
                    <li key={palette.id} style={{ display: 'inline-flex', alignItems: 'center', marginBottom: '10px', marginRight: '20px', border: '1px solid #ddd', padding: '10px' }}>
                        <span style={{ fontWeight: 'bold' }}>{palette.name}</span>
                        
                        {/* 헥스 코드 클릭 시 복사 */}
                        <span 
                            onClick={() => handleCopy(palette.hexCode)}
                            style={{ marginLeft: '10px', marginRight: '10px', cursor: 'pointer', textDecoration: 'underline' }}
                            title="클릭해서 복사"
                        >
                            {palette.hexCode}
                        </span>

                        <div 
                            onClick={() => handleCopy(palette.hexCode)}
                            style={{ 
                                width: '30px', height: '30px', backgroundColor: palette.hexCode, border: '1px solid #ccc',
                                marginRight: '10px', cursor: 'pointer'
                            }}
                            title="클릭해서 복사"
                        ></div>
                        <button 
                            onClick={() => handleDelete(palette.id)}
                            style={{
                                backgroundColor: '#ff4444', color: 'white', border: 'none', 
                                borderRadius: '4px', padding: '5px 10px', cursor: 'pointer', marginLeft: '5px'
                            }}
                        >
                            삭제
                        </button>
                    </li>
                ))}
            </ul>
        </>
    );

    return (
        <div className="content-area"> 
            {isLoggedIn ? MainUI() : AuthForm()}
        </div>
    );
}

export default App;
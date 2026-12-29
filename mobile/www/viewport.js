/* Máy nhỏ hơn 900 điểm bề ngang: dựng theo bề ngang 1000 rồi thu nhỏ, để ba khung và Media vẫn đủ chỗ. */
if (Math.max(screen.width, screen.height) < 900) document.querySelector('meta[name=viewport]').content = 'width=1000, user-scalable=no, viewport-fit=cover';

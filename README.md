# Thẻ bài đi săn · web demo

Bản demo thô để kiểm chứng luật của game thẻ bài đi săn (chơi đơn, roguelite + extraction). Nguồn luật là Master doc của dự án; demo đi theo bảng **Phạm vi demo** và các con số khởi điểm trong đó.

**Chơi thử:** https://beanpog2410.github.io/the-bai-di-san/

## Có gì trong demo
- 5 thẻ cơ bản, 40 thẻ nhặt được (20 thường, 15 hiếm, 4 cực hiếm, thẻ trống), 4 thẻ phong ấn sinh vật, 1 vật phẩm nhiệm vụ.
- 8 khu, mỗi khu 3 điểm dừng đặt tay, 2 cổng (Đông ở Đài quan sát, Tây ở Ga tàu ngầm), luôn 3 lối với dấu hiệu, la bàn warp, tuyến ẩn.
- Độ ổn định với 4 mức (Yên, Xao động, Rạn nứt, Sụp đổ), bảng chi phí, khu đóng ở mốc 60/45/30 (báo trước 10 điểm), một cổng tắt ở 30, sụp đổ ở 0.
- Chiến đấu 2 nhịp: ý định địch, lấy đà và ngắt (từ 7 sát thương), ẩn mình, điểm yếu, vết rạn, phong ấn bằng thẻ trống, bỏ chạy; 5 sinh vật và 3 biến dị.
- Nhặt, tìm kiếm, quan sát, phục kích, sự kiện lựa chọn, ghép ký ức (xem trước kết quả), balo 6 ô, 1 ô trang bị.
- Giữ cổng 3 lượt: Thủ, Lục thêm, Đốt thẻ; màn kết thúc chọn tối đa 2 lá mang về (pháo hiệu: 1 lá).
- Nhà: kho, bộ sưu tập (dấu nguyên vẹn), sửa và tháo thẻ, chọn 1 lá mang theo, 2 loại nhiệm vụ (Thu hồi, Khảo sát), 3 mảnh truyện tạm.
- Lưu tự động sau mỗi hành động (localStorage), Lưu và thoát, tiếp tục đúng chỗ cũ; tải nhật ký hành động để phát lại lỗi.
- Mẹo một luật mỗi lúc trong chuyến đầu; tuỳ chọn tắt chuyển động.

## Kỹ thuật
- TypeScript, không framework. `src/core/` là lõi luật thuần: `step(state, action) → state mới`, không gọi thời gian thực hay hoạt ảnh. `src/ui/` chỉ vẽ trạng thái và gửi hành động.
- Dữ liệu trong `src/data/*.json`: thẻ, sinh vật, khu (bể thẻ, sinh vật, điểm dừng), sự kiện, nhiệm vụ, tuyến ẩn, truyện, `config.json` (mọi con số cân bằng).
- Ngẫu nhiên có seed (mulberry32), trạng thái RNG nằm trong state: cùng seed và cùng chuỗi hành động luôn cho cùng kết quả.
- Bot: `src/core/bot.ts` (bot có ba mức tham và bot ngẫu nhiên), chạy bằng `npm run sim -- <số ván> smart|random <mức tham 0-2>`.
- Build: `npm install && npm run build` ra thư mục `docs/` (GitHub Pages phục vụ từ `main` / `docs`).

## Luật mặc định tự chọn (chỗ tài liệu còn mở)
Xem mục cuối README (cập nhật cùng kết quả bot).

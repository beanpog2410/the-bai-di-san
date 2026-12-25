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
Các con số nằm trong `src/data/config.json`, đổi ở đó là đủ.
- **Nán lại:** vào khu mới −3; điểm dừng thứ hai trong cùng khu −5, thứ ba trở đi −8 (Ga tàu ngầm gấp đôi). Giày sương giới hạn ở −3.
- **Đi vào khu kế bên** luôn tới điểm dừng đầu của khu đó; cổng nằm ở điểm dừng thứ ba của Đài quan sát và Ga tàu ngầm.
- **Khu đóng** theo thứ tự xáo theo seed, không bao giờ là khu có cổng, và không đóng khu nào làm mất đường tới cổng. Khu còn mở mà bị cắt khỏi mọi cổng thì đóng theo. Ở mốc 30, cổng xa người chơi hơn ngừng hoạt động. Ở mốc 0, chỉ giữ các khu trên đường ngắn nhất tới cổng còn lại.
- **Yên: sinh vật yếu** = đòn đánh của sinh vật −1. **Sụp đổ:** sát thương của địch +1 mỗi lượt, cộng dồn theo số lượt của trận.
- **Kẻ săn đuổi** thức dậy khi xuống mức Rạn nứt, bắt đầu cách 4 điểm dừng, mỗi lần đi gần thêm 1; bỏ chạy thì nó lùi lại 3. Hạ được thì hết chuyến không gặp lại. Điểm yếu đổi theo seed.
- **Chiến đấu:** mỗi thẻ cơ bản dùng tối đa 1 lần mỗi lượt rồi nghỉ lượt sau. Tập trung giữ đến Đòn kế tiếp. Lá Thế có sát thương (Phản đòn, Gương vỡ…) cũng tạo vết rạn nếu đúng tính chất. Thẻ trống không tốn nhịp, tính là lá Vật của lượt.
- **Hành vi sinh vật:** Chó rễ lộ diện thì đánh ngay khi bạn tới. Bầy bướm không đánh ngay; bạn rời đi thì nó bám theo, sau 2 điểm dừng tấn công và mạnh thêm 1 mỗi điểm dừng. Người gác rỗng chỉ đánh khi bạn nhặt hoặc ghép lá nó canh (lá giá trị cao nhất, hoặc hồ sơ nhiệm vụ). Đứa trẻ sương không đánh, bỏ trốn cuối lượt 3. Phục kích có 50% với chó và bướm.
- **Hạ gục** để lại vật sinh vật giữ (rút từ bể thẻ của khu, +20% hiếm) trên mặt đất, nhặt miễn phí.
- **Tìm kiếm:** 2 lá lộ ra nằm dưới đất, nhặt miễn phí 1 trong 2; lá kia nhặt như thường.
- **Dấu hiệu:** khoảng 12% điểm dừng có dấu hiệu; đúng nghĩa "thường là" 75% (Thư viện luôn đúng). Đường tới Phòng hồ sơ hiện dấu Nhiệm vụ khi đang làm Thu hồi.
- **Giữ cổng:** đợt tấn công 5, 6, 7 (+1 ở Rạn nứt, +2 ở Sụp đổ). Khi Thủ, Thế chặn, Đòn đánh lui nửa số sát thương gây ra, thẻ làm địch mất hành động thì huỷ đợt đó. Lục thêm: đợt sau +3. Đốt thẻ vẫn chịu trọn đợt của lượt đó. Mỗi lượt giữ cổng −2 ổn định.
- **Ghép:** lá chính có thể nằm dưới đất, lá phụ có thể nằm dưới đất, nhưng ít nhất một lá phải ở trong balo; kết quả vào balo. Lá phụ phải mang tính chất lá chính chưa có.
- **Vật** hỏng sau 1 lần dùng; giá trị đốt/tháo theo độ hiếm. Rêu chữa lành, Kẹo tuổi thơ, Chuông gió, Lõi warp, Pháo hiệu dùng được ngoài trận.
- **Sửa ở nhà:** sửa về nguyên vẹn, tốn đúng phần giá trị đã mất (hiếm 7 → 12 tốn 5). Mỗi hồ sơ mới có 5 nguyên liệu. Thu hồi thưởng 10, Khảo sát (3 khu khác Quảng trường) thưởng 8, chỉ khi rút tại cổng.
- **Sự kiện** luôn là lựa chọn, có lựa chọn bỏ qua. Mảnh truyện ở Thư viện được ghi ngay khi đọc (giữ cả khi gục); hai mảnh còn lại mở khi rút qua Cổng Đông hoặc Cổng Tây.

## Kiểm thử
- `npm run sim -- 3000 smart 1`: bot chơi hàng nghìn ván theo seed, báo kẹt, lỗi, mất đường tới cổng, balo quá 6 ô.
- `node .sim/campaign.js 300 6` (sau khi build bằng esbuild): nhiều chuyến liên tiếp trên một hồ sơ, có sửa, tháo, mang theo.
- `scripts/sample.ts`: tái hiện trận mẫu Người gác rỗng trong tài liệu (16 → 9 máu, vết rạn, ngưỡng 12, phong ấn).
- `scripts/uitest.mjs`: chạy giao diện trong jsdom, bot tìm và bấm đúng nút cho từng hành động.

## Kết quả bot (10.000 ván theo seed, 25/12/2026)
| Bot | Ván | Kẹt / lỗi | Rút qua cổng | Pháo hiệu | Gục | Hoàn thành nhiệm vụ | Điểm dừng trung bình | Trận trung bình |
|---|---|---|---|---|---|---|---|---|
| Thận trọng | 3.000 | 0 / 0 | 99,0% | 0,2% | 0,8% | 25,0% | 6,4 | 1,8 |
| Vừa tham | 3.000 | 0 / 0 | 83,1% | 2,6% | 14,3% | 41,0% | 10,2 | 3,6 |
| Rất tham | 3.000 | 0 / 0 | 58,2% | 8,1% | 33,7% | 32,5% | 13,1 | 5,0 |
| Ngẫu nhiên | 1.000 | 0 / 0 | 1,0% | 2,2% | 96,8% | 0,4% | 16,8 | 2,9 |

Bot chỉ kiểm tra lỗi và cân bằng thô; chỉ người chơi thật cho biết game có vui không.

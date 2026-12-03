import os
import io
import base64
import pymupdf
from pythainlp import word_tokenize
from PIL import Image

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
TEMPLATE_PDF = os.path.join(BASE_DIR, 'template.pdf')
FONT_REGULAR = os.path.join(BASE_DIR, 'fonts', 'Sarabun-Regular.ttf')
FONT_BOLD = os.path.join(BASE_DIR, 'fonts', 'Sarabun-Bold.ttf')

# Fallbacks if fonts folder missing
if not os.path.exists(FONT_REGULAR):
    FONT_REGULAR = r'C:\Windows\Fonts\tahoma.ttf'
if not os.path.exists(FONT_BOLD):
    FONT_BOLD = r'C:\Windows\Fonts\tahomabd.ttf'


class CWIEPDFEngine:
    def __init__(self, template_path=None):
        self.template_path = template_path or TEMPLATE_PDF
        self.font_regular_path = FONT_REGULAR
        self.font_bold_path = FONT_BOLD

    def _get_font(self, bold=False):
        path = self.font_bold_path if bold else self.font_regular_path
        return pymupdf.Font(fontfile=path)

    def wrap_thai(self, text, line_widths, fontsize=11, bold=False):
        """Wrap Thai text respecting max widths for each line."""
        if not text:
            return []
        
        font = self._get_font(bold)
        paragraphs = text.replace('\r\n', '\n').split('\n')
        output_lines = []
        
        line_idx = 0
        for p in paragraphs:
            if line_idx >= len(line_widths):
                break
            if not p.strip():
                output_lines.append('')
                line_idx += 1
                continue
                
            words = word_tokenize(p)
            curr = ''
            for w in words:
                if line_idx >= len(line_widths):
                    break
                max_w = line_widths[line_idx]
                test = curr + w
                if font.text_length(test, fontsize=fontsize) > max_w and curr:
                    output_lines.append(curr.strip())
                    line_idx += 1
                    curr = w
                else:
                    curr = test
            if curr and line_idx < len(line_widths):
                output_lines.append(curr.strip())
                line_idx += 1
                
        return output_lines

    def parse_date(self, date_str):
        """Parse date string into (day, month, year)."""
        if not date_str:
            return ('', '', '')
        
        # Format YYYY-MM-DD
        if '-' in date_str and len(date_str) == 10:
            parts = date_str.split('-')
            y = int(parts[0])
            m = int(parts[1])
            d = int(parts[2])
            be_y = y + 543 if y < 2400 else y
            return (f"{d:02d}", f"{m:02d}", f"{be_y}")
        
        # Format DD/MM/YYYY
        if '/' in date_str:
            parts = date_str.split('/')
            if len(parts) == 3:
                d = parts[0].strip()
                m = parts[1].strip()
                y = parts[2].strip()
                return (d, m, y)
                
        return (date_str, '', '')

    def _get_ink_color(self, color_name):
        if color_name == 'black':
            return (0.07, 0.09, 0.15)
        elif color_name == 'royal_blue':
            return (0.1, 0.25, 0.8)
        # default official navy blue
        return (0.02, 0.15, 0.45)

    def _draw_cover_dash(self, page, x0, x1, y):
        page.draw_line(
            pymupdf.Point(x0, y + 0.8), pymupdf.Point(x1, y + 0.8),
            color=(0.05, 0.1, 0.2), width=1.6, dashes="[6 4]"
        )
        page.draw_line(
            pymupdf.Point(x0, y), pymupdf.Point(x1, y),
            color=(1, 1, 1), width=1.3, dashes="[6 4]"
        )

    def fill_cover(self, page, cover_data):
        page.insert_font(fontname='sarabun_b', fontfile=self.font_bold_path)
        page.insert_font(fontname='sarabun_r', fontfile=self.font_regular_path)
        font_b = self._get_font(bold=True)

        def draw_centered_b(cx, y, text, fsize=12.0):
            w = font_b.text_length(text, fontsize=fsize)
            page.insert_text(
                pymupdf.Point(cx - w / 2, y), text,
                fontsize=fsize, fontname='sarabun_b', color=(1, 1, 1)
            )

        company = cover_data.get('company', '')
        student_name = cover_data.get('student_name', '')
        student_id = cover_data.get('student_id', '')
        major = cover_data.get('major', '')

        # Line 1: ปฏิบัติงาน ณ (dashed line x=163..348, cx=255.5; wraps cleanly with matching dash)
        if company:
            c_lines = self.wrap_thai(company, [182, 304, 304], fontsize=12.0, bold=True)
            if len(c_lines) >= 1 and c_lines[0]:
                draw_centered_b(255.5, 604.5, c_lines[0], 12.0)
            for idx, l in enumerate(c_lines[1:3]):
                if l:
                    dash_y = 635.5 + idx * 24.0
                    self._draw_cover_dash(page, 40, 347, dash_y)
                    draw_centered_b(193.5, dash_y - 7.5, l, 12.0)

        # Line 2: จัดทำโดย (dashed line x=124..347, cx=235.5; auto-shrinks slightly to fit 1 line if close)
        id_part = f"รหัส {student_id}" if student_id else ""
        combined_by = f"{student_name}   {id_part}".strip()
        if combined_by:
            if font_b.text_length(combined_by, fontsize=12.0) <= 220:
                draw_centered_b(235.5, 692.5, combined_by, 12.0)
            elif font_b.text_length(combined_by, fontsize=10.5) <= 220:
                draw_centered_b(235.5, 692.5, combined_by, 10.5)
            elif student_name and id_part:
                name_lines = self.wrap_thai(student_name, [220], fontsize=11.5, bold=True)
                if name_lines and name_lines[0]:
                    draw_centered_b(235.5, 692.5, name_lines[0], 11.5)
                draw_centered_b(235.5, 710.0, id_part, 11.0)
            else:
                b_lines = self.wrap_thai(combined_by, [220, 220], fontsize=11.5, bold=True)
                if len(b_lines) >= 1 and b_lines[0]:
                    draw_centered_b(235.5, 692.5, b_lines[0], 11.5)
                if len(b_lines) >= 2 and b_lines[1]:
                    draw_centered_b(235.5, 710.0, b_lines[1], 11.0)

        # Line 3: สาขาวิชา (dashed line x=103..342, cx=222.5; wraps cleanly onto line 2 with matching dash)
        if major:
            m_lines = self.wrap_thai(major, [238, 304], fontsize=12.0, bold=True)
            if len(m_lines) >= 1 and m_lines[0]:
                draw_centered_b(222.5, 725.5, m_lines[0], 12.0)
            if len(m_lines) >= 2 and m_lines[1]:
                self._draw_cover_dash(page, 40, 344, 756.5)
                draw_centered_b(192.0, 749.0, m_lines[1], 12.0)

    def fill_entry(self, page, entry, slot_index, ink_rgb, default_advisor=None):
        """
        slot_index: 0 for top entry, 1 for bottom entry.
        """
        # Page 2 (index 1) and Pages 3-53 (index 2..52) have slightly different margins in template.pdf
        is_page_two = (page.number == 1)
        px = 0.0 if is_page_two else 2.40
        py = 0.0 if is_page_two else -9.74
        dy = py + (0.0 if slot_index == 0 else 392.23)
        font = self._get_font(False)
        
        def draw_centered(cx, y, text, fsize=11):
            w = font.text_length(text, fontsize=fsize)
            page.insert_text(pymupdf.Point(cx + px - w/2, y + dy), text, fontsize=fsize, fontname='sarabun_r', color=ink_rgb)

        # 1. Date (Calibrated above underline)
        date_str = entry.get('date', '')
        day, month, year = self.parse_date(date_str)
        if day:
            draw_centered(70, 74.8, day, 11)
        if month:
            draw_centered(120, 74.8, month, 11)
        if year:
            draw_centered(162, 74.8, year, 11)
            
        # 2. Time (Calibrated above underline)
        time_start = entry.get('time_start', '')
        if time_start:
            if not time_start.endswith('น.') and not time_start.endswith('น'):
                time_start += ' น.'
            draw_centered(383, 74.8, time_start, 11)
            
        time_end = entry.get('time_end', '')
        if time_end:
            if not time_end.endswith('น.') and not time_end.endswith('น'):
                time_end += ' น.'
            draw_centered(522, 74.8, time_end, 11)
            
        # 3. Tasks (ลักษณะงานที่ได้ปฏิบัติ)
        tasks = entry.get('tasks', '')
        t_lines = self.wrap_thai(tasks, [380, 495, 495], fontsize=11)
        if len(t_lines) > 0 and t_lines[0]:
            page.insert_text(pymupdf.Point(155 + px, 100.2 + dy), t_lines[0], fontsize=11, fontname='sarabun_r', color=ink_rgb)
        for idx, l in enumerate(t_lines[1:3]):
            if l:
                page.insert_text(pymupdf.Point(40 + px, 123.6 + idx * 23.4 + dy), l, fontsize=11, fontname='sarabun_r', color=ink_rgb)
                
        # 4. Problems (ปัญหาที่พบ)
        problems = entry.get('problems', '')
        p_lines = self.wrap_thai(problems, [435, 495, 495], fontsize=11)
        if len(p_lines) > 0 and p_lines[0]:
            page.insert_text(pymupdf.Point(102 + px, 170.5 + dy), p_lines[0], fontsize=11, fontname='sarabun_r', color=ink_rgb)
        for idx, l in enumerate(p_lines[1:3]):
            if l:
                page.insert_text(pymupdf.Point(40 + px, 193.9 + idx * 23.4 + dy), l, fontsize=11, fontname='sarabun_r', color=ink_rgb)
                
        # 5. Solutions (แนวทางแก้ไขปัญหา)
        solutions = entry.get('solutions', '')
        s_lines = self.wrap_thai(solutions, [395, 495, 495], fontsize=11)
        if len(s_lines) > 0 and s_lines[0]:
            page.insert_text(pymupdf.Point(142 + px, 240.9 + dy), s_lines[0], fontsize=11, fontname='sarabun_r', color=ink_rgb)
        for idx, l in enumerate(s_lines[1:3]):
            if l:
                page.insert_text(pymupdf.Point(40 + px, 264.3 + idx * 23.4 + dy), l, fontsize=11, fontname='sarabun_r', color=ink_rgb)
                
        # 6. Advisor feedback (ข้อเสนอแนะจากพนักงานที่ปรึกษา)
        feedback = entry.get('feedback', '')
        f_lines = self.wrap_thai(feedback, [495, 495], fontsize=11)
        for idx, l in enumerate(f_lines[:2]):
            if l:
                page.insert_text(pymupdf.Point(40 + px, 334.6 + idx * 23.4 + dy), l, fontsize=11, fontname='sarabun_r', color=ink_rgb)
                
        # 7. Signature & Advisor Name
        advisor_name = entry.get('advisor_name') or (default_advisor.get('name') if default_advisor else '')
        sig_data = entry.get('signature_img') or (default_advisor.get('signature_img') if default_advisor else '')
        
        # Check signature image (base64)
        if sig_data and sig_data.startswith('data:image'):
            try:
                header, encoded = sig_data.split(',', 1)
                img_bytes = base64.b64decode(encoded)
                sig_rect = pymupdf.Rect(370 + px, 354 + dy, 470 + px, 381 + dy)
                page.insert_image(sig_rect, stream=img_bytes, keep_proportion=True)
            except Exception as e:
                print('Error inserting signature image:', e)
        elif entry.get('advisor_sign_text') or (default_advisor and default_advisor.get('advisor_sign_text')):
            sign_text = entry.get('advisor_sign_text') or default_advisor.get('advisor_sign_text')
            draw_centered(418, 381.5, sign_text, 11)
            
        if advisor_name:
            clean_name = advisor_name.strip().lstrip('(').rstrip(')').strip()
            if clean_name:
                draw_centered(441.5, 405.0, clean_name, 11)

    def fill_notes(self, page, notes_text, ink_rgb):
        lines = self.wrap_thai(notes_text, [520] * 28, fontsize=11)
        for i, l in enumerate(lines[:28]):
            if l:
                y = 92.5 + i * 23.44
                page.insert_text(pymupdf.Point(45, y), l, fontsize=11, fontname='sarabun_r', color=ink_rgb)

    def generate_pdf(self, form_data, export_mode='all'):
        doc = pymupdf.open(self.template_path)
        ink_color = self._get_ink_color(form_data.get('ink_color', 'navy_blue'))
        
        # 1. Fill Cover (Page 0)
        cover_data = form_data.get('cover', {})
        self.fill_cover(doc[0], cover_data)
        
        # 2. Fill Daily Logs (Pages 1 to 52)
        entries = form_data.get('entries', [])
        default_advisor = form_data.get('default_advisor', {})
        
        filled_page_indices = {0} # Cover always included
        
        for idx, entry in enumerate(entries):
            page_index = 1 + (idx // 2)
            if page_index >= 53:
                break
            
            slot = idx % 2
            page = doc[page_index]
            page.insert_font(fontname='sarabun_r', fontfile=self.font_regular_path)
            self.fill_entry(page, entry, slot, ink_color, default_advisor)
            filled_page_indices.add(page_index)
            
        # 3. Fill Additional Notes (Page 53)
        notes_text = form_data.get('notes', '')
        if notes_text.strip():
            page_notes = doc[53]
            page_notes.insert_font(fontname='sarabun_r', fontfile=self.font_regular_path)
            self.fill_notes(page_notes, notes_text, ink_color)
            filled_page_indices.add(53)
            
        # 4. Back Cover (Page 54)
        filled_page_indices.add(54)
        
        if export_mode == 'filled_only':
            new_doc = pymupdf.open()
            sorted_indices = sorted(list(filled_page_indices))
            for p_idx in sorted_indices:
                if p_idx < len(doc):
                    new_doc.insert_pdf(doc, from_page=p_idx, to_page=p_idx)
            out_bytes = new_doc.tobytes()
            new_doc.close()
            doc.close()
            return out_bytes
        else:
            out_bytes = doc.tobytes()
            doc.close()
            return out_bytes

    def render_preview_page(self, form_data, page_num=1, dpi=120):
        doc = pymupdf.open(self.template_path)
        ink_color = self._get_ink_color(form_data.get('ink_color', 'navy_blue'))
        
        p_idx = max(0, min(page_num - 1, len(doc) - 1))
        page = doc[p_idx]
        
        if p_idx == 0:
            cover_data = form_data.get('cover', {})
            self.fill_cover(page, cover_data)
        elif 1 <= p_idx <= 52:
            entries = form_data.get('entries', [])
            default_advisor = form_data.get('default_advisor', {})
            page.insert_font(fontname='sarabun_r', fontfile=self.font_regular_path)
            
            entry_idx_top = (p_idx - 1) * 2
            entry_idx_bottom = entry_idx_top + 1
            
            if entry_idx_top < len(entries):
                self.fill_entry(page, entries[entry_idx_top], 0, ink_color, default_advisor)
            if entry_idx_bottom < len(entries):
                self.fill_entry(page, entries[entry_idx_bottom], 1, ink_color, default_advisor)
        elif p_idx == 53:
            notes_text = form_data.get('notes', '')
            if notes_text.strip():
                page.insert_font(fontname='sarabun_r', fontfile=self.font_regular_path)
                self.fill_notes(page, notes_text, ink_color)
                
        pix = page.get_pixmap(dpi=dpi)
        png_bytes = pix.tobytes("png")
        doc.close()
        return base64.b64encode(png_bytes).decode('utf-8')

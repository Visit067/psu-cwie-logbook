import os
import json
import base64
import io
import re
from flask import Flask, request, jsonify, send_file, render_template
from PIL import Image
from pdf_engine import CWIEPDFEngine

app = Flask(__name__, static_folder='static', template_folder='templates')
app.config['MAX_CONTENT_LENGTH'] = 32 * 1024 * 1024 # 32 MB

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, 'data')
os.makedirs(DATA_DIR, exist_ok=True)

pdf_engine = CWIEPDFEngine()

DEFAULT_DATA = {
    "cover": {
        "company": "",
        "student_name": "",
        "student_id": "",
        "major": ""
    },
    "default_advisor": {
        "name": "",
        "position": "",
        "signature_img": "",
        "advisor_sign_text": ""
    },
    "entries": [],
    "notes": "",
    "ink_color": "navy_blue"
}

SAMPLE_DATA = {
    "cover": {
        "company": "บริษัท ดิจิทัล อินโนเวชั่น จำกัด (มหาชน)",
        "student_name": "นายธนกฤต ศรีสุวรรณ",
        "student_id": "6410210123",
        "major": "สาขาวิชาเทคโนโลยีสารสนเทศ (หลักสูตรนานาชาติ)"
    },
    "default_advisor": {
        "name": "นายวิจัย ชำนาญการ",
        "position": "Senior Software Architect & Mentor",
        "signature_img": "",
        "advisor_sign_text": "วิจัย ชำนาญการ"
    },
    "entries": [
        {
            "date": "2026-11-16",
            "time_start": "08:30",
            "time_end": "16:30",
            "tasks": "เข้าร่วมปฐมนิเทศนักศึกษา CWIE รับฟังการแนะนำโครงสร้างองค์กร และติดตั้ง Environment สำหรับงานพัฒนา Web Application",
            "problems": "ยังไม่ได้รับสิทธิ์เข้าถึง Private Repository ของทีมบน GitLab",
            "solutions": "แจ้งฝ่ายไอทีเพื่อประสานขอ Access Rights และศึกษา Requirement Document รอตอบรับ",
            "feedback": "มีความตั้งใจดี มีความกระตือรือร้นในการเตรียมความพร้อมสำหรับการทำงาน",
            "advisor_name": "นายวิจัย ชำนาญการ",
            "advisor_sign_text": "วิจัย ชำนาญการ"
        },
        {
            "date": "2026-11-17",
            "time_start": "08:30",
            "time_end": "16:30",
            "tasks": "เข้าร่วมประชุม Daily Standup Meeting ศึกษาโครงสร้างฐานข้อมูล PostgreSQL และออกแบบ API Endpoints สำหรับระบบตรวจสอบสถานะ",
            "problems": "โครงสร้างตารางข้อมูลเดิมมีความซับซ้อนและยังไม่มี ER-Diagram ล่าสุด",
            "solutions": "ใช้เครื่องมือ DBeaver ในการ Reverse Engineer ดูความสัมพันธ์ของคีย์ต่าง ๆ และปรึกษาพี่เลี้ยง",
            "feedback": "สามารถวิเคราะห์ความสัมพันธ์ของฐานข้อมูลได้ดี เข้าใจโครงสร้างได้เร็ว",
            "advisor_name": "นายวิจัย ชำนาญการ",
            "advisor_sign_text": "วิจัย ชำนาญการ"
        },
        {
            "date": "2026-11-18",
            "time_start": "08:30",
            "time_end": "16:30",
            "tasks": "พัฒนา RESTful API ด้วย Node.js และ Express สำหรับฟังก์ชันการค้นหาและกรองข้อมูลผู้ใช้งาน พร้อมเขียน Unit Test ด้วย Jest",
            "problems": "พบปัญหา CORS ระหว่างการทดสอบเชื่อมต่อกับ Frontend ที่รันคนละพอร์ต",
            "solutions": "กำหนดค่า Middleware cors() บน Express และตั้งค่า Proxy config ให้ถูกต้อง",
            "feedback": "เขียนโค้ดได้เป็นระเบียบ มีการจัดการ Error Handling ที่ครอบคลุม",
            "advisor_name": "นายวิจัย ชำนาญการ",
            "advisor_sign_text": "วิจัย ชำนาญการ"
        },
        {
            "date": "2026-11-19",
            "time_start": "08:30",
            "time_end": "16:30",
            "tasks": "ออกแบบและพัฒนาหน้าจอ Dashboard โดยใช้ Tailwind CSS รองรับการแสดงผล Responsive ทั้งบนคอมพิวเตอร์และแท็บเล็ต",
            "problems": "การจัดตำแหน่งตารางสรุปผลเมื่อเปิดบนหน้าจอขนาดเล็กมีการตกขอบ",
            "solutions": "ปรับตารางให้รองรับ horizontal scroll และเพิ่ม Card view สำหรับมุมมอง Mobile",
            "feedback": "ออกแบบ UI สวยงาม ทันสมัย และคำนึงถึงประสบการณ์ของผู้ใช้งาน (UX) เป็นอย่างดี",
            "advisor_name": "นายวิจัย ชำนาญการ",
            "advisor_sign_text": "วิจัย ชำนาญการ"
        }
    ],
    "notes": "การปฏิบัติงานสหกิจศึกษาในสัปดาห์นี้ ได้เรียนรู้กระบวนการทำงานจริงร่วมกับทีมพัฒนาซอฟต์แวร์ระดับมืออาชีพ ได้ฝึกฝนทั้งทักษะด้าน Technical Skill และ Soft Skill ในการสื่อสารและการแก้ไขปัญหาอย่างเป็นระบบ ขอขอบคุณพี่เลี้ยงและทีมงานทุกท่านที่ให้คำแนะนำที่เป็นประโยชน์อย่างยิ่ง",
    "ink_color": "navy_blue"
}


def sanitize_filename(name):
    clean = re.sub(r'[^a-zA-Z0-9_\-]', '', str(name))
    return clean[:40] if clean else 'default'


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/api/data', methods=['GET'])
def get_data():
    student_id = request.args.get('student_id', '').strip()
    if student_id:
        safe_id = sanitize_filename(student_id)
        user_file = os.path.join(DATA_DIR, f"{safe_id}.json")
        if os.path.exists(user_file):
            try:
                with open(user_file, 'r', encoding='utf-8') as f:
                    return jsonify({"status": "success", "data": json.load(f)})
            except Exception:
                pass
    return jsonify({"status": "success", "data": DEFAULT_DATA})


@app.route('/api/save', methods=['POST'])
def save_data():
    try:
        payload = request.get_json(force=True)
        student_id = payload.get('cover', {}).get('student_id', '').strip()
        safe_id = sanitize_filename(student_id)
        user_file = os.path.join(DATA_DIR, f"{safe_id}.json")
        with open(user_file, 'w', encoding='utf-8') as f:
            json.dump(payload, f, ensure_ascii=False, indent=2)
        return jsonify({"status": "success", "message": "บันทึกข้อมูลเรียบร้อยแล้ว", "student_id": safe_id})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@app.route('/api/sample-data', methods=['GET'])
def get_sample_data():
    return jsonify({"status": "success", "data": SAMPLE_DATA})


@app.route('/api/preview-page', methods=['POST'])
def preview_page():
    try:
        body = request.get_json(force=True)
        form_data = body.get('form_data', {})
        page_num = int(body.get('page_num', 1))
        dpi = int(body.get('dpi', 120))
        
        img_b64 = pdf_engine.render_preview_page(form_data, page_num=page_num, dpi=dpi)
        return jsonify({
            "status": "success",
            "page_num": page_num,
            "image": f"data:image/png;base64,{img_b64}"
        })
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@app.route('/api/export-pdf', methods=['POST'])
def export_pdf():
    try:
        body = request.get_json(force=True)
        form_data = body.get('form_data', {})
        export_mode = body.get('mode', 'all')
        
        # Auto-save student record
        try:
            student_id = form_data.get('cover', {}).get('student_id', '').strip()
            safe_id = sanitize_filename(student_id)
            user_file = os.path.join(DATA_DIR, f"{safe_id}.json")
            with open(user_file, 'w', encoding='utf-8') as f:
                json.dump(form_data, f, ensure_ascii=False, indent=2)
        except Exception:
            pass

        pdf_bytes = pdf_engine.generate_pdf(form_data, export_mode=export_mode)
        
        student_id = form_data.get('cover', {}).get('student_id', 'CWIE')
        safe_id = sanitize_filename(student_id)
        filename = f"CWIE_Logbook_{safe_id}_PSU.pdf"
        
        return send_file(
            io.BytesIO(pdf_bytes),
            mimetype='application/pdf',
            as_attachment=True,
            download_name=filename
        )
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


@app.route('/api/process-signature', methods=['POST'])
def process_signature():
    try:
        data = request.get_json(force=True)
        img_b64 = data.get('image', '')
        threshold = int(data.get('threshold', 220))
        
        if ',' in img_b64:
            img_b64 = img_b64.split(',', 1)[1]
            
        img_bytes = base64.b64decode(img_b64)
        img = Image.open(io.BytesIO(img_bytes)).convert("RGBA")
        
        datas = img.getdata()
        new_data = []
        for item in datas:
            if item[0] > threshold and item[1] > threshold and item[2] > threshold:
                new_data.append((255, 255, 255, 0))
            else:
                new_data.append(item)
        img.putdata(new_data)
        
        buf = io.BytesIO()
        img.save(buf, format="PNG")
        res_b64 = base64.b64encode(buf.getvalue()).decode('utf-8')
        return jsonify({
            "status": "success",
            "image": f"data:image/png;base64,{res_b64}"
        })
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    print(f"Starting PSU CWIE Logbook Web Application on port {port}")
    app.run(host='0.0.0.0', port=port, debug=False)

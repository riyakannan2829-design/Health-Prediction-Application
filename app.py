import os
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from datetime import datetime
from database import db
from models import Patient
from pydantic import BaseModel, EmailStr, field_validator, ValidationError

app = Flask(__name__, static_folder='../frontend', static_url_path='')
CORS(app)

db_path = os.path.join(os.path.dirname(__file__), 'database.db')
app.config['SQLALCHEMY_DATABASE_URI'] = f'sqlite:///{db_path}'
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False

db.init_app(app)

class PatientValidationSchema(BaseModel):
    full_name: str
    dob: str
    email: EmailStr
    glucose: int
    haemoglobin: float
    cholesterol: int

    @field_validator('full_name')
    def name_must_not_be_empty(cls, v):
        if not v or not v.strip():
            raise ValueError('Patient name cannot be left blank.')
        return v.strip()

    @field_validator('dob')
    def validate_dob(cls, v):
        try:
            parsed_date = datetime.strptime(v, '%Y-%m-%d').date()
        except ValueError:
            raise ValueError('DOB format must conform to YYYY-MM-DD.')
        if parsed_date > datetime.now().date():
            raise ValueError('Date of birth cannot exist in the future.')
        return v

def run_ai_prediction(glucose, haemoglobin, cholesterol):
    flags = []
    status = "Healthy"
    
    if glucose > 140:
        flags.append("High risk of Diabetes")
        status = "High Risk"
    if haemoglobin < 11.0:
        flags.append("Possible Anemia")
        status = "Critical" if status == "High Risk" else "Medium"
    if cholesterol > 240:
        flags.append("High Cholesterol Risk")
        status = "Critical" if status in ["High Risk", "Medium"] else "High Risk"
        
    if glucose > 165 or cholesterol > 280:
        status = "Critical"

    remarks = " & ".join(flags) + "." if flags else "Normal health indicators. Low risk profile."
    return remarks, status

@app.route('/')
def serve_frontend_root():
    return send_from_directory(app.static_folder, 'index.html')

@app.route('/api/patients', methods=['GET'])
def get_patients():
    try:
        patients = Patient.query.order_by(Patient.created_at.desc()).all()
        return jsonify([p.to_dict() for p in patients]), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/patients', methods=['POST'])
def create_patient():
    try:
        data = request.get_json()
        validated = PatientValidationSchema(**data)
        remarks, health_status = run_ai_prediction(validated.glucose, validated.haemoglobin, validated.cholesterol)

        new_patient = Patient(
            full_name=validated.full_name, 
            dob=datetime.strptime(validated.dob, '%Y-%m-%d').date(),
            email=validated.email, glucose=validated.glucose,
            haemoglobin=validated.haemoglobin, cholesterol=validated.cholesterol,
            remarks=remarks, health_status=health_status
        )
        db.session.add(new_patient)
        db.session.commit()
        return jsonify(new_patient.to_dict()), 201
    except ValidationError as e:
        msg = e.errors()[0]['msg']
        return jsonify({"error": msg.split(", ")[-1] if "Value error, " in msg else msg}), 400
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/patients/<int:id>', methods=['PUT'])
def update_patient(id):
    try:
        patient = Patient.query.get_or_404(id)
        data = request.get_json()
        validated = PatientValidationSchema(**data)
        remarks, health_status = run_ai_prediction(validated.glucose, validated.haemoglobin, validated.cholesterol)

        patient.full_name = validated.full_name
        patient.dob = datetime.strptime(validated.dob, '%Y-%m-%d').date()
        patient.email = validated.email
        patient.glucose = validated.glucose
        patient.haemoglobin = validated.haemoglobin
        patient.cholesterol = validated.cholesterol
        patient.remarks = remarks
        patient.health_status = health_status

        db.session.commit()
        return jsonify(patient.to_dict()), 200
    except ValidationError as e:
        msg = e.errors()[0]['msg']
        return jsonify({"error": msg.split(", ")[-1] if "Value error, " in msg else msg}), 400
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/patients/<int:id>', methods=['DELETE'])
def delete_patient(id):
    try:
        patient = Patient.query.get_or_404(id)
        db.session.delete(patient)
        db.session.commit()
        return jsonify({"message": "Success"}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/analytics/dashboard', methods=['GET'])
def get_dashboard_analytics():
    try:
        patients = Patient.query.all()
        total = len(patients)
        healthy = sum(1 for p in patients if p.health_status == "Healthy")
        medium = sum(1 for p in patients if p.health_status == "Medium")
        high_risk = sum(1 for p in patients if p.health_status == "High Risk")
        critical = sum(1 for p in patients if p.health_status == "Critical")
        
        months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
        monthly_glucose = {m: [] for m in months}
        monthly_cholesterol = {m: [] for m in months}
        
        for p in patients:
            m_str = p.created_at.strftime('%b')
            if m_str in monthly_glucose:
                monthly_glucose[m_str].append(p.glucose)
                monthly_cholesterol[m_str].append(p.cholesterol)
                
        avg_glucose_trend = {m: (round(sum(v)/len(v), 1) if v else 0) for m, v in monthly_glucose.items()}
        avg_cholesterol_trend = {m: (round(sum(v)/len(v), 1) if v else 0) for m, v in monthly_cholesterol.items()}

        return jsonify({
            "total_patients": total, "healthy_patients": healthy,
            "medium_cases": medium, "high_risk": high_risk,
            "critical_cases": critical, "glucose_trend": avg_glucose_trend,
            "cholesterol_trend": avg_cholesterol_trend
        }), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    with app.app_context():
        db.create_all()
    app.run(debug=True, port=5000)
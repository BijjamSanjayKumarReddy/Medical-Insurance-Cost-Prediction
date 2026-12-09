
from flask import Flask, render_template, request, jsonify
import pandas as pd
import numpy as np
import joblib
import os

app = Flask(__name__)

# Load trained model
if not os.path.exists("insurance_model.pkl"):
    raise FileNotFoundError(
        "Please run python train_model.py first."
    )

saved_data = joblib.load("insurance_model.pkl")

model = saved_data["model"]
features = saved_data["features"]

prediction_history = []

# ---------------------------------
# DISCOUNT BUSINESS RULES
# ---------------------------------

BASE_DISCOUNT = 10

AGE_DISCOUNT = 5
FAMILY_DISCOUNT = 5
EXPENSE_DISCOUNT = 5

MAX_DISCOUNT = 25


def calculate_discount(age, family_members, expenses):

    discount = BASE_DISCOUNT

    reasons = ["Basic discount: 0%"]

    if age >= 60:
        discount += AGE_DISCOUNT
        reasons.append("Senior age discount: +25%")

    if family_members >= 4:
        discount += FAMILY_DISCOUNT
        reasons.append("Family discount: +10%")

    if expenses >= 50000:
        discount += EXPENSE_DISCOUNT
        reasons.append("Medical expense discount: +15%")

    discount = min(discount, MAX_DISCOUNT)

    return discount, reasons


# ---------------------------------
# DURATION CALCULATION
# ---------------------------------

def calculate_duration_premium(
    annual_premium,
    duration,
    duration_type
):

    if duration_type == "year":

        total_premium = annual_premium * duration

    elif duration_type == "month":

        total_premium = (
            annual_premium * duration / 12
        )

    elif duration_type == "day":

        total_premium = (
            annual_premium * duration / 365
        )

    else:

        raise ValueError("Invalid duration type.")

    return total_premium


# ---------------------------------
# HOME PAGE
# ---------------------------------

@app.route("/")
def home():

    return render_template(
        "index.html",
        r2_train=round(saved_data["r2_train"] * 100, 2),
        r2_test=round(saved_data["r2_test"] * 100, 2),
        mae=round(saved_data["mae"], 2),
        rmse=round(saved_data["rmse"], 2)
    )


# ---------------------------------
# REAL-TIME PREDICTION API
# ---------------------------------

@app.route("/predict", methods=["POST"])
def predict():

    try:

        data = request.get_json(silent=True) or {}

        # Read personal information
        age = float(data["age"])
        gender = int(data["gender"])
        bmi = float(data["bmi"])

        family_members = int(
            data.get(
                "family_members",
                data.get("family_mumbers", data.get("children"))
            )
        )

        region = int(data["region"])
        expenses = float(data["expenses"])

        duration = float(data["duration"])
        duration_type = str(data["duration_type"]).lower()

        # Validate input
        if not 1 <= age <= 120:
            raise ValueError("Age must be between 1 and 120.")

        if gender not in [0, 1]:
            raise ValueError("Invalid gender.")

        if not 10 <= bmi <= 80:
            raise ValueError("BMI must be between 10 and 80.")

        if not 0 <= family_members <= 30:
            raise ValueError("Invalid family member count.")

        if region not in [0, 1, 2, 3]:
            raise ValueError("Invalid region.")

        if expenses < 0 or not np.isfinite(expenses):
            raise ValueError("Invalid medical expenses.")

        if not 1 <= duration <= 3650:
            raise ValueError("Duration must be between 1 and 3650.")

        if not duration.is_integer():
            raise ValueError("Duration must be a whole number.")

        duration = int(duration)

        if duration_type not in ["year", "month", "day"]:
            raise ValueError("Select years, months or days.")

        # 1. Calculate dynamic discount
        discount, discount_reasons = calculate_discount(
            age,
            family_members,
            expenses
        )

        # 2. Prepare all model features
        input_values = {
            "age": age,
            "gender": gender,
            "bmi": bmi,
            "family_mumbers": family_members,
            "family_members": family_members,
            "children": family_members,
            "discount_eligibility": discount,
            "region": region,
            "expenses": expenses
        }

        # Match exact saved training feature order
        model_input = {}

        for feature in features:

            if feature not in input_values:
                raise ValueError(
                    f"Unsupported model feature: {feature}. "
                    "Add its input to the form and backend."
                )

            model_input[feature] = input_values[feature]

        input_df = pd.DataFrame(
            [model_input],
            columns=features
        )

        # 3. Predict base annual premium
        base_annual_premium = float(
            model.predict(input_df)[0]
        )

        if not np.isfinite(base_annual_premium):
            raise ValueError("Invalid model prediction.")

        base_annual_premium = max(
            0,
            base_annual_premium
        )

        # 4. Calculate discount amount
        discount_amount = (
            base_annual_premium * discount / 100
        )

        # 5. Final annual premium
        final_annual_premium = (
            base_annual_premium - discount_amount
        )

        # 6. Duration premium
        total_premium = calculate_duration_premium(
            final_annual_premium,
            duration,
            duration_type
        )

        # 7. Coverage based on 10x annual premium
        insurance_coverage = (
            final_annual_premium * 1000
        )

        # 8. Save history
        record = {
            "age": age,
            "bmi": bmi,
            "discount": discount,
            "premium": round(total_premium, 2)
        }

        prediction_history.append(record)

        return jsonify({

            "success": True,

            "base_annual_premium": round(
                base_annual_premium, 2
            ),

            "discount_percentage": discount,

            "discount_amount": round(
                discount_amount, 2
            ),

            "annual_premium": round(
                final_annual_premium, 2
            ),

            "duration": duration,

            "duration_type": duration_type,

            "total_premium": round(
                total_premium, 2
            ),

            "insurance_coverage": round(
                insurance_coverage, 2
            ),

            "discount_reasons": discount_reasons,

            "formatted_annual_premium": (
                "₹ {:,.2f}".format(final_annual_premium)
            ),

            "formatted_total_premium": (
                "₹ {:,.2f}".format(total_premium)
            ),

            "formatted_coverage": (
                "₹ {:,.2f}".format(insurance_coverage)
            ),

            "history": prediction_history[-10:]

        })

    except (ValueError, TypeError, KeyError) as error:

        return jsonify({
            "success": False,
            "error": str(error)
        }), 400

    except Exception:

        app.logger.exception("Prediction error")

        return jsonify({
            "success": False,
            "error": "Unable to calculate insurance premium."
        }), 500


# ---------------------------------
# ANALYTICS
# ---------------------------------

@app.route("/analytics")
def analytics():

    return jsonify({

        "r2_train": saved_data["r2_train"],
        "r2_test": saved_data["r2_test"],
        "mae": saved_data["mae"],
        "rmse": saved_data["rmse"],

        "actual": saved_data["actual"],
        "predicted": saved_data["predicted"]

    })


# ---------------------------------
# HISTORY
# ---------------------------------

@app.route("/history")
def history():

    return jsonify({
        "history": prediction_history
    })


if __name__ == "__main__":

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )

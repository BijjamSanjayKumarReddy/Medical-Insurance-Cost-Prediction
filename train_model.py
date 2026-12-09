
import numpy as np
import pandas as pd
import joblib
import os
import shutil
import matplotlib.pyplot as plt

from sklearn.model_selection import train_test_split
from sklearn.linear_model import LinearRegression
from sklearn.metrics import (
    r2_score,
    mean_absolute_error,
    mean_squared_error
)

# 1. Load dataset
data = pd.read_csv("medical_insurance.csv")
data.columns = data.columns.str.strip()

# 2. Support both family_mumbers and children
if "family_mumbers" not in data.columns:
    if "children" in data.columns:
        data.rename(
            columns={"children": "family_mumbers"},
            inplace=True
        )

# 3. Encode categorical columns
data["gender"] = (
    data["gender"].astype(str).str.strip().str.lower()
    .map({
        "male": 0,
        "female": 1,
        "0": 0,
        "1": 1
    })
)

data["region"] = (
    data["region"].astype(str).str.strip().str.lower()
    .map({
        "southeast": 0,
        "southwest": 1,
        "northeast": 2,
        "northwest": 3,
        "0": 0,
        "1": 1,
        "2": 2,
        "3": 3
    })
)

# 4. Discount must be numeric percentage
data["discount_eligibility"] = pd.to_numeric(
    data["discount_eligibility"],
    errors="coerce"
)

# 5. Define features and target
X = data.drop(columns=["premium"])
Y = data["premium"]

# Convert all columns to numeric
X = X.apply(pd.to_numeric, errors="coerce")
Y = pd.to_numeric(Y, errors="coerce")

# Remove invalid rows
X = X.replace([np.inf, -np.inf], np.nan)
Y = Y.replace([np.inf, -np.inf], np.nan)

valid = X.notna().all(axis=1) & Y.notna()

X = X.loc[valid].copy()
Y = Y.loc[valid].copy()

if len(X) < 10:
    raise ValueError("Not enough valid training records.")

if not X["discount_eligibility"].between(0, 100).all():
    raise ValueError("Discount must be between 0 and 100.")

if (Y < 0).any():
    raise ValueError("Premium cannot be negative.")

feature_names = X.columns.tolist()

print("Features:", feature_names)

# 6. Train-test split
X_train, X_test, Y_train, Y_test = train_test_split(
    X,
    Y,
    test_size=0.1,
    random_state=42
)

# 7. Linear Regression
model = LinearRegression()

model.fit(X_train, Y_train)

# 8. Predictions
train_prediction = model.predict(X_train)
test_prediction = model.predict(X_test)

# 9. Evaluation
r2_train = r2_score(Y_train, train_prediction)
r2_test = r2_score(Y_test, test_prediction)

mae = mean_absolute_error(Y_test, test_prediction)

rmse = np.sqrt(
    mean_squared_error(Y_test, test_prediction)
)

print("\nMODEL PERFORMANCE")

print("Training R2:", r2_train)
print("Testing R2:", r2_test)
print("MAE:", mae)
print("RMSE:", rmse)

# 10. Actual vs Predicted graph
os.makedirs("graphs", exist_ok=True)
os.makedirs("static", exist_ok=True)

plt.figure(figsize=(10, 6))

plt.scatter(
    Y_test,
    test_prediction,
    color="blue",
    alpha=0.6,
    label="Predicted Values"
)

plt.plot(
    [Y_test.min(), Y_test.max()],
    [Y_test.min(), Y_test.max()],
    color="red",
    linewidth=2,
    label="Perfect Prediction"
)

plt.xlabel("Actual Premium")
plt.ylabel("Predicted Premium")

plt.title("Medical Insurance - Actual vs Predicted")

plt.legend()
plt.grid(True)

plt.savefig(
    "graphs/final_prediction.png",
    dpi=300,
    bbox_inches="tight"
)

plt.close()

shutil.copy(
    "graphs/final_prediction.png",
    "static/final_prediction.png"
)

# 11. Save model and metrics
joblib.dump(
    {
        "model": model,
        "features": feature_names,
        "r2_train": float(r2_train),
        "r2_test": float(r2_test),
        "mae": float(mae),
        "rmse": float(rmse),
        "actual": Y_test.tolist(),
        "predicted": test_prediction.tolist()
    },
    "insurance_model.pkl"
)

print("\nGraph saved successfully!")
print("Model saved successfully!")

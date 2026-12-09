
document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // 1. CONFIGURATION
    // ==========================================

    // Replace this with your actual merchant UPI ID.
    // There is no UPI ID input box on the website.
    const MERCHANT_UPI_ID = "YOUR_UPI_ID@BANK";

    // Replace this with your WhatsApp business number.
    // Use country code + number, without + or spaces.
    // Example format: 919876543210
    const WHATSAPP_NUMBER = "919999999999";

    // ==========================================
    // 2. ELEMENT REFERENCES
    // ==========================================

    const form = document.getElementById("insuranceForm");
    const resultSection = document.getElementById("quotation");
    const resultPanel = document.getElementById("resultPanel");
    const namesINPUT =document.getElementById("name");
    const ageInput = document.getElementById("age");
    const genderInput = document.getElementById("gender");
    const heightInput = document.getElementById("height");
    const weightInput = document.getElementById("weight");
    const bmiInput = document.getElementById("bmi");
    const familyInput = document.getElementById("familyMembers");
    const regionInput = document.getElementById("region");
    const expensesInput = document.getElementById("expenses");
    const durationInput = document.getElementById("duration");
    const durationTypeInput = document.getElementById("durationType");

    const calculateButton = document.getElementById("calculateButton");
    const calculateButtonText = document.getElementById("calculateButtonText");
    const calculateSpinner = document.getElementById("calculateSpinner");
    const formError = document.getElementById("formError");

    let latestResult = null;
    let latestCustomer = null;

    // ==========================================
    // 3. CURRENCY FORMAT
    // ==========================================

    function formatCurrency(value) {
        return "₹" + Number(value || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });
    }

    function setText(id, value) {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = value;
        }
    }

    // ==========================================
    // 4. BMI CALCULATION
    // ==========================================

    function calculateBMI() {

        const height = Number(heightInput.value);
        const weight = Number(weightInput.value);

        if (
            !Number.isFinite(height) ||
            !Number.isFinite(weight) ||
            height <= 0 ||
            weight <= 0
        ) {
            bmiInput.value = "";
            return null;
        }

        const heightMeters = height / 100;
        const bmi = weight / (heightMeters * heightMeters);

        bmiInput.value = bmi.toFixed(2);

        return Number(bmi.toFixed(2));
    }

    heightInput.addEventListener("input", calculateBMI);
    weightInput.addEventListener("input", calculateBMI);

    // ==========================================
    // 5. FORM VALIDATION
    // ==========================================

    function validateForm() {
        
        const name=namesINPUT.value;
        const age = Number(ageInput.value);
        const gender = genderInput.value;
        const bmi = calculateBMI();
        const familyMembers = Number(familyInput.value);
        const region = regionInput.value;
        const expenses = Number(expensesInput.value);
        const duration = Number(durationInput.value);
        const durationType = durationTypeInput.value;

        if (!Number.isFinite(age) || age < 1 || age > 120) {
            throw new Error("Age must be between 1 and 120.");
        }

        if (!["0", "1"].includes(gender)) {
            throw new Error("Please select your gender.");
        }

        if (!bmi || bmi < 10 || bmi > 80) {
            throw new Error("Please enter valid height and weight. BMI must be between 10 and 80.");
        }

        if (
            !Number.isInteger(familyMembers) ||
            familyMembers < 0 ||
            familyMembers > 30
        ) {
            throw new Error("Family members must be between 0 and 30.");
        }

        if (!["0", "1", "2", "3"].includes(region)) {
            throw new Error("Please select your region.");
        }

        if (!Number.isFinite(expenses) || expenses < 0) {
            throw new Error("Enter valid medical expenses.");
        }

        if (
            !Number.isInteger(duration) ||
            duration < 1 ||
            duration > 3650
        ) {
            throw new Error("Duration must be a whole number between 1 and 3650.");
        }

        if (!["year", "month", "day"].includes(durationType)) {
            throw new Error("Please select years, months or days.");
        }

        // Names and values match your Flask /predict API.
        return {
            name:namesINPUT,
            age: age,
            gender: Number(gender),
            bmi: bmi,
            family_members: familyMembers,
            region: Number(region),
            expenses: expenses,
            duration: duration,
            duration_type: durationType
        };
    }

    // ==========================================
    // 6. ERROR AND LOADING DISPLAY
    // ==========================================

    function showError(message) {
        formError.textContent = message;
        formError.classList.add("show");
    }

    function clearError() {
        formError.textContent = "";
        formError.classList.remove("show");
    }

    function setLoading(isLoading) {

        calculateButton.disabled = isLoading;

        calculateButtonText.textContent = isLoading
            ? "Calculating premium..."
            : "Calculate My Premium →";

        calculateSpinner.hidden = !isLoading;
    }

    // ==========================================
    // 7. CALL YOUR EXISTING FLASK API
    // ==========================================

    async function getPrediction(customerData) {

        const response = await fetch("/predict", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(customerData)
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(
                data.error || "Unable to calculate the premium."
            );
        }

        return data;
    }

    // ==========================================
    // 8. CUSTOMER DETAILS
    // ==========================================

    function displayCustomer(customer) {

        const genderNames = {
            0: "Male",
            1: "Female"
        };

        const regionNames = {
            0: "Southeast",
            1: "Southwest",
            2: "Northeast",
            3: "Northwest"
        };

        setText("reportAge", customer.age + " Years");
        setText("reportGender", genderNames[customer.gender]);
        setText("reportBMI", customer.bmi.toFixed(2));
        setText("reportFamily", customer.family_members);
        setText("reportRegion", regionNames[customer.region]);
        setText("reportExpenses", formatCurrency(customer.expenses));
    }

    // ==========================================
    // 9. DISCOUNT DETAILS FROM PYTHON
    // ==========================================

    function displayDiscount(data) {

        setText(
            "discountPercent",
            data.discount_percentage + "%"
        );

        setText(
            "discountAmount",
            formatCurrency(data.discount_amount)
        );

        setText(
            "reportDiscountAmount",
            "- " + formatCurrency(data.discount_amount)
        );

        const reasonsList = document.getElementById("discountReasons");

        reasonsList.replaceChildren();

        if (
            Array.isArray(data.discount_reasons) &&
            data.discount_reasons.length > 0
        ) {

            data.discount_reasons.forEach(reason => {

                const li = document.createElement("li");

                li.textContent = reason;

                reasonsList.appendChild(li);

            });

        } else {

            const li = document.createElement("li");

            li.textContent = "No discount applied.";

            reasonsList.appendChild(li);

        }
    }

    // ==========================================
    // 10. PREMIUM AND COVERAGE FROM PYTHON
    // ==========================================

    function displayPremium(data) {

        // First: base annual ML prediction.
        setText(
            "basePremium",
            formatCurrency(data.base_annual_premium)
        );

        setText(
            "reportBasePremium",
            formatCurrency(data.base_annual_premium)
        );

        // Second: coverage returned by Flask.
        setText(
            "reportCoverage",
            formatCurrency(data.insurance_coverage)
        );

        // Final annual premium after discount.
        setText(
            "reportFinalPremium",
            formatCurrency(data.annual_premium)
        );

        // Monthly equivalent.
        setText(
            "monthlyPremium",
            formatCurrency(data.annual_premium / 12)
        );

        // Duration.
        const unitNames = {
            year: "Year(s)",
            month: "Month(s)",
            day: "Day(s)"
        };

        setText(
            "reportDuration",
            data.duration + " " + unitNames[data.duration_type]
        );

        // Total premium for selected duration.
        setText(
            "durationTotal",
            formatCurrency(data.total_premium)
        );
    }

    // ==========================================
    // 11. DISPLAY COMPLETE RESULT
    // ==========================================

    function displayResult(data, customer) {

        displayCustomer(customer);
        displayDiscount(data);
        displayPremium(data);

        latestResult = data;
        latestCustomer = customer;

        resultSection.hidden = false;

        resultPanel.classList.remove("report-entered");

        // Restart result animation.
        void resultPanel.offsetWidth;

        resultPanel.classList.add("report-entered");

        resultSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }

    // ==========================================
    // 12. FORM SUBMISSION
    // ==========================================

    form.addEventListener("submit", async event => {

        event.preventDefault();

        clearError();

        try {

            const customerData = validateForm();

            setLoading(true);

            // Premium is calculated by your Flask backend.
            const prediction = await getPrediction(customerData);

            displayResult(prediction, customerData);

        } catch (error) {

            showError(error.message);

        } finally {

            setLoading(false);

        }

    });

    // ==========================================
    // 13. PRINT REPORT
    // ==========================================

    document.getElementById("printResult").addEventListener("click", () => {

        if (!latestResult) {
            showError("Calculate your premium before printing.");
            return;
        }

        window.print();

    });

    // ==========================================
    // 14. UPI QR PAYMENT WINDOW
    // ==========================================

    const paymentModal = document.getElementById("paymentModal");
    const openPaymentButton = document.getElementById("openPayment");
    const closePaymentButton = document.getElementById("closePayment");
    const qrContainer = document.getElementById("qrcode");
    const qrAmount = document.getElementById("qrAmount");
    const openUpiApp = document.getElementById("openUpiApp");

    function isValidUPI(upiId) {
        return /^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/.test(upiId);
    }

    function openPaymentWindow() {

        if (!latestResult) {
            alert("Please calculate your premium first.");
            return;
        }

        if (
            !MERCHANT_UPI_ID ||
            MERCHANT_UPI_ID === "YOUR_UPI_ID@BANK" ||
            !isValidUPI(MERCHANT_UPI_ID)
        ) {
            alert(
                "Please replace YOUR_UPI_ID@BANK in script.js with your actual merchant UPI ID."
            );
            return;
        }

        const amount = Number(latestResult.total_premium);

        if (!Number.isFinite(amount) || amount <= 0) {
            alert("The payment amount is invalid.");
            return;
        }

        const paymentDetails = new URLSearchParams({
            pa: MERCHANT_UPI_ID,
            pn: "AarogyaSure",
            am: amount.toFixed(2),
            cu: "INR",
            tn: "AarogyaSure premium estimate"
        });

        const upiPaymentLink = "upi://pay?" + paymentDetails.toString();

        qrContainer.replaceChildren();

        qrAmount.textContent = formatCurrency(amount);

        if (typeof QRCode === "undefined") {
            alert("QR code library did not load. Check your internet connection.");
            return;
        }

        new QRCode(qrContainer, {
            text: upiPaymentLink,
            width: 200,
            height: 200,
            colorDark: "#071a2e",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.H
        });

        openUpiApp.href = upiPaymentLink;

        paymentModal.classList.add("show");
        paymentModal.setAttribute("aria-hidden", "false");

        document.body.classList.add("modal-open");
    }

    function closePaymentWindow() {

        paymentModal.classList.remove("show");
        paymentModal.setAttribute("aria-hidden", "true");

        document.body.classList.remove("modal-open");
    }

    openPaymentButton.addEventListener("click", openPaymentWindow);

    closePaymentButton.addEventListener("click", closePaymentWindow);

    paymentModal.addEventListener("click", event => {

        if (event.target === paymentModal) {
            closePaymentWindow();
        }

    });

    document.addEventListener("keydown", event => {

        if (event.key === "Escape") {
            closePaymentWindow();
        }

    });

    // ==========================================
    // 15. MOBILE NAVIGATION
    // ==========================================

    const menuToggle = document.getElementById("menuToggle");
    const navMenu = document.getElementById("navMenu");

    menuToggle.addEventListener("click", () => {

        navMenu.classList.toggle("active");

        menuToggle.textContent = navMenu.classList.contains("active")
            ? "×"
            : "☰";

    });

    navMenu.querySelectorAll("a").forEach(link => {

        link.addEventListener("click", () => {

            navMenu.classList.remove("active");
            menuToggle.textContent = "☰";

        });

    });

    // ==========================================
    // 16. NAVBAR SCROLL EFFECT
    // ==========================================

    const navbar = document.getElementById("navbar");
    const backToTop = document.getElementById("backToTop");

    function updateScrollUI() {

        const scrollPosition = window.scrollY;

        navbar.classList.toggle("scrolled", scrollPosition > 30);

        backToTop.classList.toggle("show", scrollPosition > 450);

    }

    window.addEventListener("scroll", updateScrollUI, {
        passive: true
    });

    updateScrollUI();

    backToTop.addEventListener("click", () => {

        window.scrollTo({
            top: 0,
            behavior: "smooth"
        });

    });

    // ==========================================
    // 17. SCROLL REVEAL ANIMATION
    // ==========================================

    const revealElements = document.querySelectorAll(".reveal");

    if ("IntersectionObserver" in window) {

        const revealObserver = new IntersectionObserver(entries => {

            entries.forEach(entry => {

                if (entry.isIntersecting) {

                    entry.target.classList.add("visible");

                    revealObserver.unobserve(entry.target);

                }

            });

        }, {
            threshold: 0.12
        });

        revealElements.forEach(element => {
            revealObserver.observe(element);
        });

    } else {

        revealElements.forEach(element => {
            element.classList.add("visible");
        });

    }

    // ==========================================
    // 18. AUTOMATIC IMAGE SLIDESHOW
    // ==========================================

    const slides = [
        {
            image: "/static/images/healthcare-1.jpg",
            kicker: "HEALTHCARE",
            title: "Your health matters."
        },
        {
            image: "/static/images/healthcare-2.jpg",
            kicker: "FAMILY WELLNESS",
            title: "Care for the people you love."
        },
        {
            image: "/static/images/healthcare-3.jpg",
            kicker: "HEALTH AWARENESS",
            title: "A healthier tomorrow begins today."
        }
    ];

    const slideImage = document.getElementById("slideImage");
    const slideKicker = document.getElementById("slideKicker");
    const slideTitle = document.getElementById("slideTitle");
    const slideCount = document.getElementById("slideCount");
    const slideDots = document.querySelectorAll("#slideDots button");
    const slideshow = document.querySelector(".slideshow");

    let currentSlide = 0;
    let slideTimer;

    function showSlide(index) {

        currentSlide = (index + slides.length) % slides.length;

        const slide = slides[currentSlide];

        slideshow.classList.add("changing");

        const nextImage = new Image();

        nextImage.onload = () => {

            slideImage.src = slide.image;

            slideKicker.textContent = slide.kicker;
            slideTitle.textContent = slide.title;

            slideCount.textContent =
                String(currentSlide + 1).padStart(2, "0") +
                " / " +
                String(slides.length).padStart(2, "0");

            slideDots.forEach((dot, dotIndex) => {
                dot.classList.toggle("active", dotIndex === currentSlide);
            });

            setTimeout(() => {
                slideshow.classList.remove("changing");
            }, 200);

        };

        nextImage.onerror = () => {
            slideshow.classList.remove("changing");
        };

        nextImage.src = slide.image;
    }

    function startSlideShow() {

        clearInterval(slideTimer);

        slideTimer = setInterval(() => {
            showSlide(currentSlide + 1);
        }, 4500);

    }

    document.getElementById("nextSlide").addEventListener("click", () => {

        showSlide(currentSlide + 1);
        startSlideShow();

    });

    document.getElementById("prevSlide").addEventListener("click", () => {

        showSlide(currentSlide - 1);
        startSlideShow();

    });

    slideDots.forEach((dot, index) => {

        dot.addEventListener("click", () => {

            showSlide(index);
            startSlideShow();

        });

    });

    startSlideShow();

    // ==========================================
    // 19. ANIMATED COUNTERS
    // ==========================================

    const counters = document.querySelectorAll(".counter");

    function animateCounter(counter) {

        const target = Number(counter.dataset.target);
        const duration = 1200;
        const startTime = performance.now();

        function updateCounter(now) {

            const progress = Math.min(
                (now - startTime) / duration,
                1
            );

            const eased = 1 - Math.pow(1 - progress, 3);

            counter.textContent = Math.floor(target * eased);

            if (progress < 1) {
                requestAnimationFrame(updateCounter);
            }

        }

        requestAnimationFrame(updateCounter);
    }

    if ("IntersectionObserver" in window) {

        const counterObserver = new IntersectionObserver(entries => {

            entries.forEach(entry => {

                if (entry.isIntersecting) {

                    animateCounter(entry.target);

                    counterObserver.unobserve(entry.target);

                }

            });

        }, {
            threshold: 0.5
        });

        counters.forEach(counter => {
            counterObserver.observe(counter);
        });

    }

    // ==========================================
    // 20. LIVE CLOCK
    // ==========================================

    function updateClock() {

        const now = new Date();

        setText(
            "liveClock",
            now.toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit"
            })
        );

    }

    updateClock();
    setInterval(updateClock, 1000);

    // ==========================================
    // 21. VIDEO AUTOPLAY
    // ==========================================

    document.querySelectorAll(".video-card video").forEach(video => {

        video.muted = true;
        video.loop = true;
        video.playsInline = true;

        const playPromise = video.play();

        if (playPromise !== undefined) {

            playPromise.catch(() => {
                // Browser may block autoplay.
                // The video can still be started manually.
            });

        }

    });

    // ==========================================
    // 22. CONTACT DEMO FORM
    // ==========================================

    document.getElementById("contactForm").addEventListener("submit", event => {

        event.preventDefault();

        setText(
            "contactStatus",
            "Thank you. This is a demonstration form and no message was sent."
        );

        event.target.reset();

    });

    // ==========================================
    // 23. WHATSAPP BUTTON
    // ==========================================

    const whatsappButton = document.querySelector(".whatsapp-float");

    whatsappButton.href =
        "https://wa.me/" + WHATSAPP_NUMBER;

    // ==========================================
    // 24. FOOTER YEAR
    // ==========================================

    setText("year", new Date().getFullYear());

});

const nameInput = document.getElementById("name");

nameInput.addEventListener("input", function () {
    document.getElementById("outputName").textContent = this.value;
});
/* 1. Generate Automatic Username */

function createUsername(name, users) {
    var username = name.toLowerCase();
    username = username.replace(/\s+/g, "");
    username = username.replace(/[^a-z0-9]/g, "");

    var number;
    var newUsername;
    var usernameExists = true;

    while (usernameExists) {
        number = Math.floor(Math.random() * 90) + 10;
        newUsername = username + "_" + number;

        usernameExists = false;

        for (var i = 0; i < users.length; i++) {
            if (users[i].username === newUsername) {
                usernameExists = true;
                break;
            }
        }
    }

    return newUsername;
}

/* 2. Get The Sign Up Form */

const signupForm = document.getElementById("signup-form");

const FIELD_IDS = ["name", "email", "password", "confirm"];

const STRENGTH_LABELS = ["", "Weak", "Fair", "Good", "Strong"];

/* 3. Password Strength */

function scorePassword(password) {
    let score = 0;

    if (password.length >= 8) {
        score++;
    }

    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) {
        score++;
    }

    if (/\d/.test(password)) {
        score++;
    }

    if (/[^A-Za-z0-9]/.test(password)) {
        score++;
    }

    return score;
}

/* 4. Display Password Strength */

function showMeter(meterId, level, label) {
    const meter = document.getElementById(meterId);

    if (!meter) {
        return;
    }

    meter.dataset.level = level;

    const meterLabel = meter.querySelector("b");

    if (meterLabel) {
        meterLabel.textContent = label;
    }
}

function updateMeters() {
    const password = document.getElementById("password").value;
    const confirm = document.getElementById("confirm").value;

    const score = scorePassword(password);

    showMeter(
        "password-strength",
        score,
        STRENGTH_LABELS[score]
    );

    if (confirm === "") {
        showMeter("confirm-strength", 0, "");
    } else if (confirm === password) {
        showMeter("confirm-strength", 4, "Match");
    } else {
        showMeter("confirm-strength", 1, "No match");
    }
}

/* 5. Collect Form Information */

function getValues() {
    const values = {};

    for (const id of FIELD_IDS) {
        values[id] = document.getElementById(id).value;
    }

    values.terms = signupForm.elements.terms.checked;

    return values;
}

/* 6. Validate The Form */

function validate(values) {
    const errors = {};

    if (values.name.trim().length < 2) {
        errors.name = "Please enter your full name.";
    }

    if (values.email.trim() === "") {
        errors.email = "Please enter your email.";
    } else if (!isValidEmail(values.email.trim())) {
        errors.email = "That email does not look right. Try name@example.com.";
    }

    if (values.password.length < 8) {
        errors.password = "Your password must be at least 8 characters.";
    } else if (scorePassword(values.password) < 2) {
        errors.password = "Make your password stronger by adding a mix of letters, numbers or symbols.";
    }

    if (values.confirm === "") {
        errors.confirm = "Please confirm your password.";
    } else if (values.confirm !== values.password) {
        errors.confirm = "The two passwords do not match.";
    }

    if (!values.terms) {
        errors.terms = "Please agree to the Terms and Privacy Policy to continue.";
    }

    return errors;
}

/* 7. Display Form Errors */

function showErrors(errors) {

    for (const field in errors) {
        if (field === "terms") {
            showStatus(errors[field], "error");
        } else {
            setError(field, errors[field]);
        }
    }

    const firstProblem = Object.keys(errors)[0];

    if (firstProblem === "terms") {
        signupForm.elements.terms.focus();
    } else {
        document.getElementById(firstProblem).focus();
    }
}

/* 8. Input Events */

FIELD_IDS.forEach(function(id) {

    document.getElementById(id).addEventListener("input", function() {

        clearError(id);
        showStatus("", "");

        updateMeters();

    });

});

signupForm.elements.terms.addEventListener("change", function() {
    showStatus("", "");
});

/* 9. Sign Up Form Submission */

signupForm.addEventListener("submit", function(event) {

    event.preventDefault();

    FIELD_IDS.forEach(clearError);
    showStatus("", "");

    const values = getValues();

    const errors = validate(values);

    if (Object.keys(errors).length > 0) {
        showErrors(errors);
        return;
    }

    /* 10. Check For Existing Email */

    const email = values.email.trim().toLowerCase();

    const users = Store.get("kpako_users", []);

    if (!Array.isArray(users)) {
        showStatus("Unable to check accounts. Please try again.", "error");
        return;
    }

    let emailExists = false;

    for (const user of users) {
        if (user.email === email) {
            emailExists = true;
            break;
        }
    }

    if (emailExists) {
        setError("email", "An account with this email already exists. Try signing in.");
        document.getElementById("email").focus();
        return;
    }

    /* 11. Create And Save The New User */

    const newUser = {
        id: Date.now(),
        name: values.name.trim(),
        username: createUsername(values.name.trim(), users),
        email: email,
        password: values.password,
        createdAt: new Date().toISOString()
    };

    users.push(newUser);

    Store.set("kpako_users", users);

    /* 12. Save The User Session */

    Store.set("kpako_session", {
        id: newUser.id,
        name: newUser.name,
        username: newUser.username,
        email: newUser.email
    });

    showStatus("Account created! Taking you to Kpako...", "success");

    setTimeout(function() {
        window.location.href = "home.html";
    }, 800);

});

updateMeters();
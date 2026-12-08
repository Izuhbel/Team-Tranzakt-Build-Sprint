/* 1. Get The Sign In Form */

const signinForm = document.getElementById("signin-form");

const SIGNIN_FIELDS = ["email", "password"];

/* 2. Validate The Form */

function validateSignin(values) {
    const errors = {};

    if (values.email.trim() === "") {
        errors.email = "Please enter your email.";
    } else if (!isValidEmail(values.email.trim())) {
        errors.email = "That email does not look right. Try name@example.com.";
    }

    if (values.password === "") {
        errors.password = "Please enter your password.";
    }

    return errors;
}

/* 3. Input Events */

SIGNIN_FIELDS.forEach(function(id) {

    document.getElementById(id).addEventListener("input", function() {
        clearError(id);
        showStatus("", "");
    });

});

/* 4. Forgot Password Link */

const forgotLink = document.querySelector(".auth__forgot a");

if (forgotLink) {

    forgotLink.addEventListener("click", function(event) {
        event.preventDefault();
        showStatus("Password reset is coming soon.", "success");
    });

}

/* 5. Sign In Form Submission */

signinForm.addEventListener("submit", function(event) {

    event.preventDefault();

    SIGNIN_FIELDS.forEach(clearError);
    showStatus("", "");

    const values = {
        email: document.getElementById("email").value,
        password: document.getElementById("password").value
    };

    const errors = validateSignin(values);

    if (Object.keys(errors).length > 0) {

        for (const field in errors) {
            setError(field, errors[field]);
        }

        const firstProblem = Object.keys(errors)[0];
        document.getElementById(firstProblem).focus();

        return;
    }

    /* 6. Check Saved User Information */

    const email = values.email.trim().toLowerCase();
    const users = Store.get("kpako_users", []);

    if (!Array.isArray(users)) {
        showStatus("Unable to check your account. Please try again.", "error");
        return;
    }

    let matchedUser = null;

    for (const user of users) {

        if (user.email === email && user.password === values.password) {
            matchedUser = user;
            break;
        }

    }

    if (!matchedUser) {
        showStatus("Email or password is not correct. New here? Create an account first.", "error");
        return;
    }

    /* 7. Create Login Session */
    Store.set("kpako_session", {
        id: matchedUser.id,
        name: matchedUser.name,
        email: matchedUser.email
    });

    const firstName = matchedUser.name.split(" ")[0];

    showStatus("Welcome back, " + firstName + "! Taking you to Kpako...", "success");

    setTimeout(function() {
        window.location.href = "home.html";
    }, 800);

});

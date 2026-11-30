/* Keep the provider form independent of the existing email/password form. */
(() => {
    const start = document.getElementById('googleStart');
    start?.addEventListener('submit', () => {
        const current = document.getElementById('authForm');
        const selected = current?.querySelector('[name="role"]:checked');
        start.elements.role.value = selected?.value === 'owner' ? 'owner' : 'player';
        start.elements.returnTo.value = current?.elements.ReturnTo?.value || '';
    });

    const role = document.getElementById('googleRole');
    const proof = document.getElementById('googleProof');
    function updateProof() {
        const owner = role.value === 'owner';
        document.getElementById('googleOwnerProof').hidden = !owner;
        proof.required = owner;
        if (!owner) proof.value = '';
    }
    if (role && proof) {
        role.addEventListener('change', updateProof);
        updateProof();
    }
})();

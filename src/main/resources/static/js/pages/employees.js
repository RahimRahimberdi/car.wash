let allEmployees = [];
let currentFilterType = 0; // 0: barcha, 1: qarzdorlar, 2: qarzsizlar, 3: jami qarz summasi (bu ham qarzdorlar)

document.addEventListener("DOMContentLoaded", () => {
    getData();
    
    document.getElementById('searchInput').addEventListener('input', (e) => {
        applyFilters();
    });

    // Karta bosilgandagi haqiqiy (press) animatsiyasi
    document.addEventListener('pointerdown', (e) => {
        const card = e.target.closest('[id^="card-"]');
        if (!card) return;
        
        let startVal = 1;
        let startVel = 0;
        
        if (card.scaleSpring) {
            startVal = card.scaleSpring.value;
            startVel = card.scaleSpring.velocity;
            card.scaleSpring.stop();
        }
        
        if (card.releaseFn) {
            window.removeEventListener('pointerup', card.releaseFn);
            window.removeEventListener('pointercancel', card.releaseFn);
        }
        
        card.scaleSpring = window.Fluid.spring({
            from: startVal,
            velocity: startVel,
            damping: 1, // pastga bosganda sakramasin, silliq tushsin
            response: 0.15,
            onUpdate: v => { card.style.transform = `scale(${v})`; }
        });
        card.scaleSpring.to(0.95);
        
        const release = () => {
            let curVal = card.scaleSpring ? card.scaleSpring.value : 0.95;
            let curVel = card.scaleSpring ? card.scaleSpring.velocity : 0;
            if (card.scaleSpring) card.scaleSpring.stop();
            
            card.scaleSpring = window.Fluid.spring({
                from: curVal,
                velocity: curVel,
                damping: 0.5,
                response: 0.35,
                onUpdate: v => { card.style.transform = `scale(${v})`; },
                onRest: () => { card.style.removeProperty('transform'); }
            });
            card.scaleSpring.to(1);
            
            window.removeEventListener('pointerup', release);
            window.removeEventListener('pointercancel', release);
            card.releaseFn = null;
        };
        
        card.releaseFn = release;
        window.addEventListener('pointerup', release);
        window.addEventListener('pointercancel', release);
    });
});

async function getData() {
    try {
        const res = await fetch(`/api/user/payment/stats`);
        if(res.status !== 200) {
            notify('error', "Ma'lumot olishda xatolik");
            throw new Error(res.statusText);
        }
        const data = await res.json();
        allEmployees = data.data.employees || [];
        filterCards(currentFilterType);
        cardInfo(data.data);
    } catch(error) {
        notify('error', "Ma'lumot olishda xatolik");
        console.error(error);
    }
}

function filterCards(type) {
    currentFilterType = type;
    
    for (let i = 0; i <= 3; i++) {
        const card = document.getElementById(`card-${i}`);
        if (card) {
            card.classList.remove('border-blue-500', 'bg-blue-500/5');
            card.classList.add('border-[var(--line)]', 'bg-[#0e131b]/90');
        }
    }
    
    const selectedCard = document.getElementById(`card-${type}`);
    if (selectedCard) {
        selectedCard.classList.remove('border-[var(--line)]', 'bg-[#0e131b]/90');
        selectedCard.classList.add('border-blue-500', 'bg-blue-500/5');
    }
    
    applyFilters();
}

function applyFilters() {
    let filtered = allEmployees;
    
    // Karta bo'yicha filtrlash
    if (currentFilterType === 1 || currentFilterType === 3) {
        filtered = filtered.filter(emp => (emp.totalDebt || 0) > 0);
    } else if (currentFilterType === 2) {
        filtered = filtered.filter(emp => (emp.totalDebt || 0) <= 0);
    }
    
    // Qidiruv bo'yicha filtrlash
    const query = document.getElementById('searchInput').value.toLowerCase();
    if (query) {
        filtered = filtered.filter(emp => emp.fullName.toLowerCase().includes(query));
    }
    
    renderTable(filtered);
}

function cardInfo(data) {
    const total = data.employeesCount || 0;
    const noDebt = data.employeesNoDebt || 0;
    const debt = data.employeesDebt || 0;
    
    document.getElementById('employeesCount').innerHTML = total;
    document.getElementById('employeesNoDebt').innerHTML = noDebt;
    document.getElementById('employeesDebt').innerHTML = debt;
    document.getElementById('totalDebt').innerHTML = (data.totalDebt || 0).toLocaleString() + ` <span class="text-sm font-normal text-slate-500">so'm</span>`;
    
    if(document.getElementById('totalEmployeesForDebtCard')) {
        document.getElementById('totalEmployeesForDebtCard').innerHTML = `${total} ta xodimdan`;
    }
    if(document.getElementById('noDebtPercentage')) {
        const percentage = total > 0 ? Math.round((noDebt / total) * 100) : 0;
        document.getElementById('noDebtPercentage').innerHTML = `${percentage}% xodimlar`;
    }
    if(document.getElementById('totalEmployeesForTable')) {
        document.getElementById('totalEmployeesForTable').innerHTML = `Jami ${total} ta xodim`;
    }
}

function renderTable(data) {
    let tbody = document.getElementById('employeesTbody');
    tbody.innerHTML = '';
    
    if(data.length < 1) {
        tbody.innerHTML = `<tr><td colspan="7" class="px-5 py-8 text-center text-sm text-slate-500">Ma'lumot topilmadi</td></tr>`;
        return;
    }
    
    const colorClasses = [
        { bg: 'bg-blue-500/10', text: 'text-blue-400' },
        { bg: 'bg-purple-500/10', text: 'text-purple-400' },
        { bg: 'bg-orange-500/10', text: 'text-orange-400' },
        { bg: 'bg-cyan-500/10', text: 'text-cyan-400' },
        { bg: 'bg-pink-500/10', text: 'text-pink-400' }
    ];

    data.forEach((row, index) => {
        const initials = row.fullName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
        const indexStr = String(index + 1).padStart(2, '0');
        const hasDebt = row.totalDebt > 0;
        const color = colorClasses[index % colorClasses.length];
        
        const statusHtml = hasDebt 
            ? `<span class="inline-flex items-center gap-1.5 rounded-full bg-red-500/10 px-2.5 py-1 text-xs font-medium text-red-400">
                 <span class="h-1.5 w-1.5 rounded-full bg-red-400"></span> Qarzdor
               </span>`
            : `<span class="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-400">
                 <span class="h-1.5 w-1.5 rounded-full bg-emerald-400"></span> Qarzi yo'q
               </span>`;

        let actionHtml = ``;
        if (row.employeePaymentId) {
            actionHtml += `<button onclick="openHistoryModal(${row.employeePaymentId})" class="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-blue-500/10 px-3 text-xs font-medium text-blue-400 transition hover:bg-blue-500/20" title="Tarix">
                <iconsax-icon name="refresh-arrow-01" type="linear" size="16"></iconsax-icon> Tarix
            </button>`;
            
            if (hasDebt) {
                actionHtml += `<div class="flex items-center rounded-lg border border-[var(--line)] bg-[#090d13]">
                     <input type="number" value="${row.totalDebt || 0}" id="amount${row.employeePaymentId}" placeholder="Summa" class="h-9 w-24 bg-transparent px-3 text-xs text-white outline-none placeholder:text-slate-600" />
                     <button onclick="payDebt(${row.employeePaymentId})" class="flex h-9 items-center gap-1.5 border-l border-[var(--line)] px-3 text-xs font-medium text-emerald-400 transition hover:bg-emerald-500/10">
                         <iconsax-icon name="tick-circle" type="bold" size="16"></iconsax-icon> To'lash
                     </button>
                   </div>`;
            }
        }

        tbody.innerHTML += `
        <tr class="transition hover:bg-white/[0.02]">
            <td class="px-5 py-4 text-sm text-slate-500">${indexStr}</td>
            <td class="px-5 py-4">
                <div class="flex items-center gap-3">
                    <div class="flex h-9 w-9 items-center justify-center rounded-full ${color.bg} text-sm font-medium ${color.text}">
                        ${initials}
                    </div>
                    <div>
                        <div class="text-sm font-medium text-white">${row.fullName}</div>
                        <div class="text-xs text-slate-500">Xodim</div>
                    </div>
                </div>
            </td>
            <td class="px-5 py-4 text-sm font-medium text-white">${(row.totalRevenue || 0).toLocaleString()} so'm</td>
            <td class="px-5 py-4 text-sm text-slate-300">${(row.share || 0).toLocaleString()} so'm</td>
            <td class="px-5 py-4 text-sm font-medium ${hasDebt ? 'text-red-400' : 'text-emerald-400'}">${(row.totalDebt || 0).toLocaleString()} so'm</td>
            <td class="px-5 py-4">${statusHtml}</td>
            <td class="px-5 py-4">
                <div class="flex items-center justify-end gap-2">
                    ${actionHtml}
                </div>
            </td>
        </tr>`;
    });
    
    if (window.Fluid && window.Fluid.spring && tbody.children.length > 0) {
        const wrapper = tbody.closest('.overflow-x-auto');
        if (wrapper) wrapper.style.overflowY = 'hidden';
        
        let enterSpring = window.Fluid.spring({
            from: 15,
            damping: 0.9,
            response: 0.35,
            onUpdate: v => {
                tbody.style.transform = `translateY(${v}px)`;
                tbody.style.opacity = `${1 - (v / 15)}`;
            },
            onRest: () => {
                tbody.style.removeProperty('transform');
                tbody.style.removeProperty('opacity');
                if (wrapper) wrapper.style.removeProperty('overflow-y');
            }
        });
        enterSpring.to(0);
    }
}

async function payDebt(id) {
    const amount = document.getElementById(`amount${id}`).value
    try{
        const res = await fetch(`/api/user/pay/${id}?amount=${amount}`,{
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            }
        })
        if(!res.ok){
            throw new Error(`Error ${res.statusText}`)
        }
        const data = await res.json();
        getData()
        console.log(data)
        notify('success',"Mu'vofaqiyatli saqlandi")
    }catch (e) {
        notify('error',"To'lash da xatolik yuz berdi")
        console.error("Error : ",e)
    }
}

async function openHistoryModal(id) {
    const modal = document.getElementById('historyModal');
    const content = document.getElementById('historyModalContent');
    const tbody = document.getElementById('historyTbody');
    
    tbody.innerHTML = `<tr><td colspan="2" class="py-4 text-center text-sm text-slate-500">Yuklanmoqda...</td></tr>`;
    
    modal.classList.remove('opacity-0', 'pointer-events-none');
    modal.classList.add('opacity-100', 'pointer-events-auto');
    content.classList.remove('scale-95');
    content.classList.add('scale-100');
    
    try {
        const res = await fetch(`/api/user/${id}/history`);
        if (!res.ok) throw new Error(res.statusText);
        
        const data = await res.json();
        const historyList = data.data || [];
        
        tbody.innerHTML = '';
        if (historyList.length === 0) {
            tbody.innerHTML = `<tr><td colspan="2" class="py-4 text-center text-sm text-slate-500">Tarix mavjud emas</td></tr>`;
            return;
        }
        
        historyList.forEach(item => {
            const date = new Date(item.paymentAt).toLocaleString('uz-UZ', { 
                year: 'numeric', month: '2-digit', day: '2-digit', 
                hour: '2-digit', minute: '2-digit' 
            });
            tbody.innerHTML += `
                <tr>
                    <td class="py-3">${date}</td>
                    <td class="py-3 text-right font-medium text-emerald-400">${(item.amount || 0).toLocaleString()} so'm</td>
                </tr>
            `;
        });
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="2" class="py-4 text-center text-sm text-red-400">Xatolik yuz berdi</td></tr>`;
        console.error(e);
    }
}

function closeHistoryModal() {
    const modal = document.getElementById('historyModal');
    const content = document.getElementById('historyModalContent');
    
    modal.classList.remove('opacity-100', 'pointer-events-auto');
    modal.classList.add('opacity-0', 'pointer-events-none');
    content.classList.remove('scale-100');
    content.classList.add('scale-95');
}
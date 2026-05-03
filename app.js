"use strict";

(function () {
  const STORAGE_KEY = "monthlyData";
  const POSITIONS = ["Junior", "Middle", "Senior", "Lead", "Architect", "BO"];
  const MONTHS = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December"
  ];
  const YEARS = [2025, 2026, 2027];
  const now = new Date();
  const DEFAULT_PERIOD = { year: 2026, month: now.getMonth() };
  const state = {
    sidebarCollapsed: false,
    activeView: "projects",
    year: DEFAULT_PERIOD.year,
    month: DEFAULT_PERIOD.month,
    sort: {
      projects: { key: "companyName", direction: "asc" },
      employees: { key: "name", direction: "asc" }
    },
    filters: { projects: {}, employees: {} },
    drawer: null,
    modal: null,
    floating: null,
    actionMenu: null,
    inlineEdit: null
  };

  const app = document.querySelector("#app");

  function uid(prefix) {
    return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function periodKey(year = state.year, month = state.month) {
    return `${year}-${month}`;
  }

  function deepClone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function formatCurrency(value) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(Number(value || 0));
  }

  function formatNumber(value, digits = 2) {
    return Number(value || 0).toFixed(digits);
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function getDaysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
  }

  function isWeekend(year, month, day) {
    const weekDay = new Date(year, month, day).getDay();
    return weekDay === 0 || weekDay === 6;
  }

  function countWorkingDays(year, month) {
    const days = getDaysInMonth(year, month);
    let count = 0;
    for (let day = 1; day <= days; day += 1) {
      if (!isWeekend(year, month, day)) {
        count += 1;
      }
    }
    return count;
  }

  function calculateAge(dateOfBirth) {
    const dob = new Date(dateOfBirth);
    let age = now.getFullYear() - dob.getFullYear();
    const monthDiff = now.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) {
      age -= 1;
    }
    return age;
  }

  function getVacationCoefficientForPeriod(employee, year, month) {
    const workingDays = countWorkingDays(year, month);
    const vacationWorkingDays = (employee.vacationDays || []).filter(
      (day) => !isWeekend(year, month, day)
    ).length;
    if (workingDays === 0) {
      return 1;
    }
    return (workingDays - vacationWorkingDays) / workingDays;
  }

  function getVacationCoefficient(employee) {
    return getVacationCoefficientForPeriod(employee, state.year, state.month);
  }

  function getMonthLabel(year = state.year, month = state.month) {
    return `${MONTHS[month]} ${year}`;
  }

  function loadStore() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createSampleStore();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    try {
      return JSON.parse(raw);
    } catch (error) {
      const fallback = createSampleStore();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback));
      return fallback;
    }
  }

  function saveStore(store) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  }

  function ensureCurrentMonth(store) {
    const key = periodKey();
    if (!store[key]) {
      store[key] = { employees: [], projects: [] };
    }
    return store[key];
  }

  function getMonthData() {
    const store = loadStore();
    return ensureCurrentMonth(store);
  }

  function updateMonthData(mutator) {
    const store = loadStore();
    const monthData = ensureCurrentMonth(store);
    mutator(monthData, store);
    saveStore(store);
    render();
  }

  function getRawCounts() {
    const entities = getEntities();
    return {
      employeeCount: entities.employees.length,
      projectCount: entities.projects.length,
      assignedCount: entities.employees.filter((employee) => employee.assignmentDetails.length > 0).length,
      totalEstimatedIncome: entities.totalEstimatedIncome
    };
  }

  function createSampleStore() {
    const janKey = "2026-0";
    const febKey = "2026-1";
    const employees = [
      {
        id: uid("emp"),
        name: "Amina",
        surname: "Kassym",
        dateOfBirth: "1993-03-14",
        position: "Lead",
        salary: 5400,
        vacationDays: [6, 7],
        assignments: []
      },
      {
        id: uid("emp"),
        name: "Daniel",
        surname: "Turner",
        dateOfBirth: "1990-09-03",
        position: "Senior",
        salary: 4800,
        vacationDays: [15, 16, 17],
        assignments: []
      },
      {
        id: uid("emp"),
        name: "Mira",
        surname: "Lee",
        dateOfBirth: "1997-06-22",
        position: "Middle",
        salary: 3300,
        vacationDays: [],
        assignments: []
      }
    ];
    const projects = [
      {
        id: uid("proj"),
        projectName: "Orion Platform",
        companyName: "Northwind Labs",
        budget: 16000,
        capacity: 3,
        assignments: []
      },
      {
        id: uid("proj"),
        projectName: "Atlas Revamp",
        companyName: "Copper & Co",
        budget: 11000,
        capacity: 2,
        assignments: []
      }
    ];
    employees[0].assignments.push({
      projectId: projects[0].id,
      capacity: 0.9,
      fit: 1
    });
    employees[1].assignments.push({
      projectId: projects[0].id,
      capacity: 0.8,
      fit: 0.9
    });
    employees[2].assignments.push({
      projectId: projects[1].id,
      capacity: 0.7,
      fit: 0.8
    });
    employees.forEach((employee) => {
      employee.assignments.forEach((assignment) => {
        const project = projects.find((item) => item.id === assignment.projectId);
        project.assignments.push({
          employeeId: employee.id,
          capacity: assignment.capacity,
          fit: assignment.fit
        });
      });
    });

    return {
      [janKey]: { employees, projects },
      [febKey]: {
        employees: deepClone(employees).map((employee) => ({
          ...employee,
          vacationDays: []
        })),
        projects: deepClone(projects)
      }
    };
  }

  function getEntitiesForPeriod(year, month, monthData) {
    const employees = deepClone(monthData.employees || []);
    const projects = deepClone(monthData.projects || []);
    const employeeById = Object.fromEntries(employees.map((item) => [item.id, item]));
    const projectById = Object.fromEntries(projects.map((item) => [item.id, item]));

    projects.forEach((project) => {
      project.calculatedAssignments = (project.assignments || [])
        .map((assignment) => {
          const employee = employeeById[assignment.employeeId];
          if (!employee) {
            return null;
          }
          const vacationCoefficient = getVacationCoefficientForPeriod(employee, year, month);
          const effectiveCapacity =
            Number(assignment.capacity) * Number(assignment.fit) * vacationCoefficient;
          return {
            ...assignment,
            employee,
            vacationDays: employee.vacationDays || [],
            vacationCoefficient,
            effectiveCapacity
          };
        })
        .filter(Boolean)
        .sort((a, b) =>
          `${a.employee.name} ${a.employee.surname}`.localeCompare(
            `${b.employee.name} ${b.employee.surname}`
          )
        );

      project.usedEffectiveCapacity = project.calculatedAssignments.reduce(
        (sum, assignment) => sum + assignment.effectiveCapacity,
        0
      );
      project.capacityForRevenue = Math.max(project.capacity, project.usedEffectiveCapacity);
      project.revenuePerEffectiveCapacity =
        project.capacityForRevenue > 0 ? project.budget / project.capacityForRevenue : 0;
      project.totalRevenue = project.revenuePerEffectiveCapacity * project.usedEffectiveCapacity;
      project.totalCost = project.calculatedAssignments.reduce(
        (sum, assignment) =>
          sum + assignment.employee.salary * Math.max(0.5, Number(assignment.capacity)),
        0
      );
      project.estimatedIncome = project.totalRevenue - project.totalCost;
    });

    employees.forEach((employee) => {
      employee.age = calculateAge(employee.dateOfBirth);
      employee.vacationCoefficient = getVacationCoefficientForPeriod(employee, year, month);
      employee.capacityUsed = (employee.assignments || []).reduce(
        (sum, assignment) => sum + Number(assignment.capacity),
        0
      );
      employee.assignmentDetails = (employee.assignments || [])
        .map((assignment) => {
          const project = projectById[assignment.projectId];
          if (!project) {
            return null;
          }
          const projectCalc = projects.find((item) => item.id === project.id);
          const effectiveCapacity =
            Number(assignment.capacity) * Number(assignment.fit) * employee.vacationCoefficient;
          const revenue = projectCalc.revenuePerEffectiveCapacity * effectiveCapacity;
          const cost = employee.salary * Math.max(0.5, Number(assignment.capacity));
          return {
            ...assignment,
            project,
            effectiveCapacity,
            revenue,
            cost,
            profit: revenue - cost
          };
        })
        .filter(Boolean)
        .sort((a, b) => a.project.projectName.localeCompare(b.project.projectName));

      employee.estimatedPayment =
        employee.assignmentDetails.length === 0
          ? employee.salary * 0.5
          : employee.assignmentDetails.reduce((sum, assignment) => sum + assignment.cost, 0);
      employee.projectedIncome = employee.assignmentDetails.reduce(
        (sum, assignment) => sum + assignment.profit,
        0
      );
    });

    const totalEstimatedIncome =
      projects.reduce((sum, project) => sum + project.estimatedIncome, 0) -
      employees
        .filter((employee) => employee.assignmentDetails.length === 0)
        .reduce((sum, employee) => sum + employee.salary * 0.5, 0);

    return { employees, projects, totalEstimatedIncome };
  }

  function getEntities() {
    return getEntitiesForPeriod(state.year, state.month, getMonthData());
  }

  function getFilteredAndSorted(view) {
    const entities = getEntities();
    let items = entities[view];
    const filters = state.filters[view];
    Object.entries(filters).forEach(([key, value]) => {
      if (!value) {
        return;
      }
      const normalized = String(value).toLowerCase();
      items = items.filter((item) => {
        if (key === "position") {
          return item.position === value;
        }
        if (key === "projectName") {
          return String(item.projectName).toLowerCase().includes(normalized);
        }
        if (key === "companyName") {
          return String(item.companyName).toLowerCase().includes(normalized);
        }
        if (key === "name" || key === "surname") {
          return String(item[key]).toLowerCase().includes(normalized);
        }
        return true;
      });
    });
    const { key, direction } = state.sort[view];
    items.sort((a, b) => {
      const dir = direction === "asc" ? 1 : -1;
      const aValue = a[key];
      const bValue = b[key];
      if (typeof aValue === "number" || typeof bValue === "number") {
        return ((Number(aValue) || 0) - (Number(bValue) || 0)) * dir;
      }
      return String(aValue || "").localeCompare(String(bValue || "")) * dir;
    });
    return { ...entities, [view]: items };
  }

  function setSort(view, key) {
    const current = state.sort[view];
    if (current.key === key) {
      current.direction = current.direction === "asc" ? "desc" : "asc";
    } else {
      current.key = key;
      current.direction = "asc";
    }
    render();
  }

  function openFilter(anchorRect, view, column) {
    state.floating = {
      type: "filter",
      view,
      column,
      value: state.filters[view][column] || "",
      anchorRect
    };
    render();
  }

  function updateFilterValue(value) {
    if (!state.floating || state.floating.type !== "filter") {
      return;
    }
    state.floating.value = value;
    renderFloatingOnly();
  }

  function applyFilter() {
    if (!state.floating || state.floating.type !== "filter") {
      return;
    }
    const { view, column, value } = state.floating;
    if (value) {
      state.filters[view][column] = value;
    } else {
      delete state.filters[view][column];
    }
    state.floating = null;
    render();
  }

  function clearAllFilters(view) {
    state.filters[view] = {};
    render();
  }

  function removeFilter(view, key) {
    delete state.filters[view][key];
    render();
  }

  function validateEmployee(values) {
    const errors = {};
    if (!/^[\p{L}]{3,}$/u.test((values.name || "").trim())) {
      errors.name = "Name must be at least 3 letters.";
    }
    if (!/^[\p{L}]{3,}$/u.test((values.surname || "").trim())) {
      errors.surname = "Surname must be at least 3 letters.";
    }
    if (!values.dateOfBirth) {
      errors.dateOfBirth = "Date of birth is required.";
    } else if (calculateAge(values.dateOfBirth) < 18) {
      errors.dateOfBirth = "Employee must be at least 18 years old.";
    }
    if (!POSITIONS.includes(values.position)) {
      errors.position = "Select a valid position.";
    }
    if (!(Number(values.salary) > 0)) {
      errors.salary = "Salary must be a positive number.";
    }
    return errors;
  }

  function validateProject(values) {
    const errors = {};
    if (!/^[\p{L}0-9 ]{3,}$/u.test((values.projectName || "").trim())) {
      errors.projectName = "Project name must be at least 3 characters.";
    }
    if (!/^[\p{L}0-9 &-]{2,}$/u.test((values.companyName || "").trim())) {
      errors.companyName = "Company name must be at least 2 characters.";
    }
    if (!(Number(values.budget) > 0)) {
      errors.budget = "Budget must be a positive number.";
    }
    if (!(Number(values.capacity) >= 1) || Number(values.capacity) % 1 !== 0) {
      errors.capacity = "Capacity must be an integer greater than or equal to 1.";
    }
    return errors;
  }

  function openEmployeeDrawer() {
    const values = {
      name: "",
      surname: "",
      dateOfBirth: "",
      position: "",
      salary: ""
    };
    state.drawer = {
      type: "employee-form",
      values,
      errors: validateEmployee(values)
    };
    render();
  }

  function openProjectDrawer() {
    const values = {
      projectName: "",
      companyName: "",
      budget: "",
      capacity: 1
    };
    state.drawer = {
      type: "project-form",
      values,
      errors: validateProject(values)
    };
    render();
  }

  function updateDrawerField(field, value) {
    if (!state.drawer) {
      return;
    }
    state.drawer.values[field] = value;
    state.drawer.errors =
      state.drawer.type === "employee-form"
        ? validateEmployee(state.drawer.values)
        : validateProject(state.drawer.values);
    renderDrawerOnly();
  }

  function submitDrawer() {
    if (!state.drawer) {
      return;
    }
    const { type, values } = state.drawer;
    const errors =
      type === "employee-form" ? validateEmployee(values) : validateProject(values);
    state.drawer.errors = errors;
    if (Object.keys(errors).length > 0) {
      renderDrawerOnly();
      return;
    }

    updateMonthData((monthData) => {
      if (type === "employee-form") {
        monthData.employees.push({
          id: uid("emp"),
          name: values.name.trim(),
          surname: values.surname.trim(),
          dateOfBirth: values.dateOfBirth,
          position: values.position,
          salary: Number(values.salary),
          vacationDays: [],
          assignments: []
        });
      } else {
        monthData.projects.push({
          id: uid("proj"),
          projectName: values.projectName.trim(),
          companyName: values.companyName.trim(),
          budget: Number(values.budget),
          capacity: Number(values.capacity),
          assignments: []
        });
      }
      state.drawer = null;
    });
  }

  function confirmDeleteEmployee(employeeId) {
    const { employees } = getEntities();
    const employee = employees.find((item) => item.id === employeeId);
    state.modal = {
      type: "confirm",
      title: "Delete Employee",
      body: `Delete ${employee.name} ${employee.surname} from ${getMonthLabel()}?`,
      onConfirm: () => {
        updateMonthData((monthData) => {
          monthData.employees = monthData.employees.filter((item) => item.id !== employeeId);
          monthData.projects.forEach((project) => {
            project.assignments = (project.assignments || []).filter(
              (assignment) => assignment.employeeId !== employeeId
            );
          });
          state.modal = null;
        });
      }
    };
    render();
  }

  function confirmDeleteProject(projectId) {
    const { projects } = getEntities();
    const project = projects.find((item) => item.id === projectId);
    state.modal = {
      type: "confirm",
      title: "Delete Project",
      body: `Delete ${project.projectName} from ${getMonthLabel()}?`,
      onConfirm: () => {
        updateMonthData((monthData) => {
          monthData.projects = monthData.projects.filter((item) => item.id !== projectId);
          monthData.employees.forEach((employee) => {
            employee.assignments = (employee.assignments || []).filter(
              (assignment) => assignment.projectId !== projectId
            );
          });
          state.modal = null;
        });
      }
    };
    render();
  }

  function openProjectEmployees(projectId) {
    state.modal = { type: "project-details", projectId };
    render();
  }

  function openEmployeeAssignments(employeeId) {
    state.modal = { type: "employee-details", employeeId };
    render();
  }

  function openVacationCalendar(employeeId) {
    const { employees } = getEntities();
    const employee = employees.find((item) => item.id === employeeId);
    state.modal = {
      type: "vacation",
      employeeId,
      selectedDays: [...(employee.vacationDays || [])]
    };
    render();
  }

  function toggleVacationDay(day) {
    if (!state.modal || state.modal.type !== "vacation") {
      return;
    }
    const selected = new Set(state.modal.selectedDays);
    if (selected.has(day)) {
      selected.delete(day);
    } else {
      selected.add(day);
    }
    state.modal.selectedDays = [...selected].sort((a, b) => a - b);
    renderModalOnly();
  }

  function saveVacationDays() {
    if (!state.modal || state.modal.type !== "vacation") {
      return;
    }
    const { employeeId, selectedDays } = state.modal;
    updateMonthData((monthData) => {
      const employee = monthData.employees.find((item) => item.id === employeeId);
      if (employee) {
        employee.vacationDays = [...selectedDays];
      }
      state.modal = null;
    });
  }

  function formatVacationRanges(days) {
    if (!days.length) {
      return "No vacation days selected";
    }
    const sorted = [...days].sort((a, b) => a - b);
    const ranges = [];
    let start = sorted[0];
    let previous = sorted[0];
    for (let index = 1; index <= sorted.length; index += 1) {
      const day = sorted[index];
      const contiguous =
        day === previous + 1 ||
        (day > previous &&
          Array.from({ length: day - previous - 1 }, (_, offset) => previous + offset + 1).every(
            (between) => isWeekend(state.year, state.month, between)
          ));
      if (day && contiguous) {
        previous = day;
        continue;
      }
      ranges.push([start, previous]);
      start = day;
      previous = day;
    }
    return ranges
      .map(([rangeStart, rangeEnd]) => {
        const left = `${String(rangeStart).padStart(2, "0")}.${String(state.month + 1).padStart(
          2,
          "0"
        )}`;
        const right = `${String(rangeEnd).padStart(2, "0")}.${String(state.month + 1).padStart(
          2,
          "0"
        )}`;
        return rangeStart === rangeEnd ? left : `${left}-${right}`;
      })
      .join(", ");
  }

  function openAssignmentPopup(employeeId, anchorRect, existingProjectId) {
    const { employees, projects } = getEntities();
    const employee = employees.find((item) => item.id === employeeId);
    if (!projects.length) {
      state.modal = {
        type: "confirm",
        title: "No Projects Available",
        body: "Add a project for this month before assigning an employee.",
        confirmLabel: "OK",
        hideCancel: true,
        onConfirm: () => {
          state.modal = null;
          render();
        }
      };
      render();
      return;
    }
    const currentCapacity = employee.capacityUsed;
    state.floating = {
      type: "assignment",
      employeeId,
      projectId: existingProjectId || (projects[0] ? projects[0].id : ""),
      capacity: 0.1,
      fit: 1,
      errors: {},
      anchorRect,
      editingProjectId: existingProjectId || null,
      currentCapacity
    };
    if (existingProjectId) {
      const assignment = employee.assignments.find((item) => item.projectId === existingProjectId);
      state.floating.capacity = Number(assignment.capacity);
      state.floating.fit = Number(assignment.fit);
    }
    render();
  }

  function updateAssignmentField(field, value) {
    if (!state.floating || state.floating.type !== "assignment") {
      return;
    }
    state.floating[field] = field === "projectId" ? value : Number(value);
    state.floating.errors = validateAssignmentState(state.floating);
    renderFloatingOnly();
  }

  function validateAssignmentState(floatingState) {
    const errors = {};
    const { employees, projects } = getEntities();
    const employee = employees.find((item) => item.id === floatingState.employeeId);
    const project = projects.find((item) => item.id === floatingState.projectId);
    if (!project) {
      errors.projectId = "Choose a project.";
    }
    if (!(floatingState.capacity > 0)) {
      errors.capacity = "Capacity must be greater than 0.";
    }
    if (floatingState.fit < 0 || floatingState.fit > 1) {
      errors.fit = "Fit must be between 0.0 and 1.0.";
    }
    const alreadyAssigned = (employee.assignments || []).some(
      (item) =>
        item.projectId === floatingState.projectId &&
        item.projectId !== floatingState.editingProjectId
    );
    if (alreadyAssigned) {
      errors.projectId = "Employee is already assigned to this project.";
    }
    const existingCapacity = (employee.assignments || [])
      .filter((item) => item.projectId !== floatingState.editingProjectId)
      .reduce((sum, item) => sum + Number(item.capacity), 0);
    if (existingCapacity + floatingState.capacity > 1.5) {
      errors.capacity = "Employee capacity cannot exceed 1.5.";
    }
    return errors;
  }

  function saveAssignment() {
    if (!state.floating || state.floating.type !== "assignment") {
      return;
    }
    const errors = validateAssignmentState(state.floating);
    state.floating.errors = errors;
    if (Object.keys(errors).length > 0) {
      renderFloatingOnly();
      return;
    }
    const { employeeId, projectId, capacity, fit, editingProjectId } = state.floating;
    updateMonthData((monthData) => {
      const employee = monthData.employees.find((item) => item.id === employeeId);
      const project = monthData.projects.find((item) => item.id === projectId);
      if (!employee || !project) {
        state.floating = null;
        return;
      }
      if (editingProjectId) {
        employee.assignments = employee.assignments.map((assignment) =>
          assignment.projectId === editingProjectId ? { projectId, capacity, fit } : assignment
        );
        monthData.projects.forEach((item) => {
          item.assignments = item.assignments.filter(
            (assignment) => assignment.employeeId !== employeeId
          );
        });
        employee.assignments.forEach((assignment) => {
          const linkedProject = monthData.projects.find((item) => item.id === assignment.projectId);
          linkedProject.assignments.push({
            employeeId,
            capacity: assignment.capacity,
            fit: assignment.fit
          });
        });
      } else {
        employee.assignments.push({ projectId, capacity, fit });
        project.assignments.push({ employeeId, capacity, fit });
      }
      state.floating = null;
    });
  }

  function openUnassignConfirm(employeeId, projectId) {
    const { employees, projects } = getEntities();
    const employee = employees.find((item) => item.id === employeeId);
    const project = projects.find((item) => item.id === projectId);
    const assignment = employee.assignmentDetails.find((item) => item.projectId === projectId);
    const beforeProjectCapacity = project.usedEffectiveCapacity;
    const afterProjectCapacity = beforeProjectCapacity - assignment.effectiveCapacity;
    const beforeProjectIncome = project.estimatedIncome;
    const afterCapacityForRevenue = Math.max(project.capacity, afterProjectCapacity);
    const afterRevenuePerEffectiveCapacity =
      afterCapacityForRevenue > 0 ? project.budget / afterCapacityForRevenue : 0;
    const afterProjectRevenue = afterRevenuePerEffectiveCapacity * afterProjectCapacity;
    const afterProjectCost = project.totalCost - assignment.cost;
    const afterProjectIncome = afterProjectRevenue - afterProjectCost;
    state.modal = {
      type: "unassign",
      employeeId,
      projectId,
      metrics: {
        employee,
        project,
        assignment,
        beforeProjectCapacity,
        afterProjectCapacity,
        beforeProjectIncome,
        afterProjectIncome
      }
    };
    render();
  }

  function confirmUnassign() {
    if (!state.modal || state.modal.type !== "unassign") {
      return;
    }
    const { employeeId, projectId } = state.modal;
    updateMonthData((monthData) => {
      const employee = monthData.employees.find((item) => item.id === employeeId);
      const project = monthData.projects.find((item) => item.id === projectId);
      if (employee) {
        employee.assignments = employee.assignments.filter((item) => item.projectId !== projectId);
      }
      if (project) {
        project.assignments = project.assignments.filter((item) => item.employeeId !== employeeId);
      }
      state.modal = null;
    });
  }

  function startInlineEdit(type, id, field) {
    state.inlineEdit = { type, id, field };
    render();
  }

  function saveInlineEdit(type, id, field, value) {
    updateMonthData((monthData) => {
      const employee = monthData.employees.find((item) => item.id === id);
      if (!employee) {
        return;
      }
      if (field === "salary") {
        const numeric = Number(value);
        if (numeric > 0) {
          employee.salary = numeric;
        }
      } else if (field === "position" && POSITIONS.includes(value)) {
        employee.position = value;
      }
      state.inlineEdit = null;
    });
  }

  function cancelInlineEdit() {
    state.inlineEdit = null;
    render();
  }

  function openSeedModal() {
    const store = loadStore();
    const current = periodKey();
    const months = Object.entries(store)
      .filter(([key]) => key !== current)
      .map(([key, value]) => {
        const [year, month] = key.split("-").map(Number);
        const entities = computeEntitiesForPeriod(year, month, value);
        return {
          key,
          year,
          month,
          employees: value.employees.length,
          projects: value.projects.length,
          totalEstimatedIncome: entities.totalEstimatedIncome
        };
      });
    state.modal = { type: "seed", months };
    render();
  }

  function computeEntitiesForPeriod(year, month, monthData) {
    return getEntitiesForPeriod(year, month, monthData);
  }

  function seedFromMonth(key) {
    const store = loadStore();
    const currentKey = periodKey();
    if (!store[key]) {
      return;
    }
    state.modal = {
      type: "confirm",
      title: "Seed Data",
      body: `Copy ${MONTHS[Number(key.split("-")[1])]} ${key.split("-")[0]} into ${getMonthLabel()}?`,
      onConfirm: () => {
        const snapshot = deepClone(store[key]);
        snapshot.employees.forEach((employee) => {
          employee.vacationDays = [];
        });
        store[currentKey] = snapshot;
        saveStore(store);
        state.modal = null;
        render();
      }
    };
    render();
  }

  function switchView(view) {
    state.activeView = view;
    render();
  }

  function navigateToEmployee(employee) {
    state.activeView = "employees";
    state.filters.employees = { name: employee.name, surname: employee.surname };
    state.actionMenu = null;
    state.modal = null;
    render();
  }

  function navigateToProject(project) {
    state.activeView = "projects";
    state.filters.projects = { projectName: project.projectName };
    state.actionMenu = null;
    state.modal = null;
    render();
  }

  function openActionMenu(anchorRect, payload) {
    state.actionMenu = { anchorRect, ...payload };
    render();
  }

  function closeOverlays() {
    state.drawer = null;
    state.modal = null;
    state.floating = null;
    state.actionMenu = null;
    state.inlineEdit = null;
    render();
  }

  function closeFloating() {
    state.floating = null;
    render();
  }

  function closeActionMenu() {
    state.actionMenu = null;
    render();
  }

  function getSortIcon(view, key) {
    const current = state.sort[view];
    if (current.key !== key) {
      return "⇅";
    }
    return current.direction === "asc" ? "↑" : "↓";
  }

  function render() {
    const data = getFilteredAndSorted(state.activeView);
    const heroCounts = getRawCounts();
    app.innerHTML = `
      <div class="app-shell ${state.sidebarCollapsed ? "sidebar-collapsed" : ""}">
        ${renderSidebar()}
        <main class="content">
          ${renderHero(heroCounts)}
          ${renderTable(data)}
        </main>
      </div>
      ${renderDrawer()}
      ${renderModal(data)}
      ${renderFloating()}
      ${renderActionMenu()}
    `;
    bindEvents();
  }

  function renderSidebar() {
    return `
      <aside class="sidebar">
        <div class="brand">
          <div class="brand-title">Dashboard 📋</div>
          <button class="icon-btn" data-action="toggle-sidebar">${
            state.sidebarCollapsed ? "→" : "☰"
          }</button>
        </div>
        <div class="sidebar-section">
          <div class="period-controls">
            <label>
              <span>Month</span>
              <select data-action="select-month">
                ${MONTHS.map(
                  (label, index) =>
                    `<option value="${index}" ${index === state.month ? "selected" : ""}>${label}</option>`
                ).join("")}
              </select>
            </label>
            <label>
              <span>Year</span>
              <select data-action="select-year">
                ${YEARS.map(
                  (year) =>
                    `<option value="${year}" ${year === state.year ? "selected" : ""}>${year}</option>`
                ).join("")}
              </select>
            </label>
          </div>
        </div>
        <nav class="sidebar-nav">
          <button class="nav-btn ${state.activeView === "projects" ? "active" : ""}" data-action="view-projects">
            <span>📁</span><span class="nav-label">Projects</span>
          </button>
          <button class="nav-btn ${state.activeView === "employees" ? "active" : ""}" data-action="view-employees">
            <span>👥</span><span class="nav-label">Employees</span>
          </button>
        </nav>
        <div class="sidebar-footer">
          <button class="primary-btn seed-btn" data-action="seed-data">
            <span>⟳</span><span class="seed-label">Seed Data</span>
          </button>
        </div>
      </aside>
    `;
  }

  function renderHero(data) {
    const employeeCount = data.employeeCount;
    const projectCount = data.projectCount;
    const assignedCount = data.assignedCount;
    return `
      <section class="content-card">
        <div class="hero">
          <div>
            <p class="muted">Monthly planning snapshot for ${getMonthLabel()}</p>
            <h1>Employee &amp; Project Dashboard</h1>
            <p>Track staffing, vacations, capacity, and income projections across each monthly snapshot.</p>
          </div>
          <div class="hero-actions">
            <button class="primary-btn" data-action="add-project">Add Project</button>
            <button class="success-btn" data-action="add-employee">Add Employee</button>
          </div>
        </div>
        <div class="stat-grid">
          <div class="stat-card">
            <span class="muted">Projects</span>
            <strong>${projectCount}</strong>
          </div>
          <div class="stat-card">
            <span class="muted">Employees</span>
            <strong>${employeeCount}</strong>
          </div>
          <div class="stat-card">
            <span class="muted">Assigned Employees</span>
            <strong>${assignedCount}</strong>
          </div>
          <div class="stat-card">
            <span class="muted">Total Estimated Income</span>
            <strong class="${data.totalEstimatedIncome >= 0 ? "money-positive" : "money-negative"}">${formatCurrency(
              data.totalEstimatedIncome
            )}</strong>
          </div>
        </div>
      </section>
    `;
  }

  function renderFilterChips(view) {
    const filters = state.filters[view];
    const entries = Object.entries(filters);
    if (entries.length === 0) {
      return "";
    }
    return `
      <div class="chips-row">
        ${entries
          .map(
            ([key, value]) =>
              `<button class="chip" data-action="remove-filter" data-view="${view}" data-key="${key}">
                ${key}: ${value} ×
              </button>`
          )
          .join("")}
        ${
          entries.length >= 2
            ? `<button class="chip" data-action="clear-filters" data-view="${view}">Clear Filters</button>`
            : ""
        }
      </div>
    `;
  }

  function renderTable(data) {
    return state.activeView === "projects" ? renderProjectsTable(data) : renderEmployeesTable(data);
  }

  function renderProjectsTable(data) {
    return `
      <section class="table-card">
        <div class="table-toolbar">
          <div>
            <h2>Projects</h2>
            <p class="muted">Revenue uses max(project capacity, total effective capacity used).</p>
          </div>
        </div>
        ${renderFilterChips("projects")}
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                ${renderHeader("projects", "companyName", "Company Name", true)}
                ${renderHeader("projects", "projectName", "Project Name", true)}
                ${renderHeader("projects", "budget", "Budget")}
                ${renderHeader("projects", "usedEffectiveCapacity", "Employee Capacity")}
                <th>Employees</th>
                ${renderHeader("projects", "estimatedIncome", "Estimated Income")}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${
                data.projects.length
                  ? data.projects
                      .map((project) => {
                        const over = project.usedEffectiveCapacity > project.capacity;
                        return `
                          <tr>
                            <td>${project.companyName}</td>
                            <td>${project.projectName}</td>
                            <td>${formatCurrency(project.budget)}</td>
                            <td class="${over ? "status-over" : "status-safe"}">
                              ${formatNumber(project.usedEffectiveCapacity, 2)}/${formatNumber(project.capacity, 0)}
                            </td>
                            <td>
                              <button class="link-btn" data-action="show-project-employees" data-project-id="${project.id}">
                                Show Employees (${project.calculatedAssignments.length})
                              </button>
                            </td>
                            <td class="${project.estimatedIncome >= 0 ? "money-positive" : "money-negative"}">
                              ${formatCurrency(project.estimatedIncome)}
                            </td>
                            <td>
                              <button class="danger-btn" data-action="delete-project" data-project-id="${project.id}">Delete</button>
                            </td>
                          </tr>
                        `;
                      })
                      .join("")
                  : `<tr><td colspan="7"><div class="empty-state">No projects in this month yet.</div></td></tr>`
              }
            </tbody>
          </table>
        </div>
        <div class="summary-row">
          <span class="muted">Total Estimated Income includes bench payments for unassigned employees.</span>
          <strong class="${data.totalEstimatedIncome >= 0 ? "money-positive" : "money-negative"}">
            ${formatCurrency(data.totalEstimatedIncome)}
          </strong>
        </div>
      </section>
    `;
  }

  function renderEmployeesTable(data) {
    return `
      <section class="table-card">
        <div class="table-toolbar">
          <div>
            <h2>Employees</h2>
            <p class="muted">Bench cost uses a minimum payment of 0.5 × salary.</p>
          </div>
        </div>
        ${renderFilterChips("employees")}
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                ${renderHeader("employees", "name", "Name", true)}
                ${renderHeader("employees", "surname", "Surname", true)}
                ${renderHeader("employees", "age", "Age")}
                ${renderHeader("employees", "position", "Position", true)}
                ${renderHeader("employees", "salary", "Salary")}
                ${renderHeader("employees", "estimatedPayment", "Estimated Payment")}
                <th>Project</th>
                ${renderHeader("employees", "projectedIncome", "Projected Income")}
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${
                data.employees.length
                  ? data.employees
                      .map((employee) => {
                        const editingPosition =
                          state.inlineEdit &&
                          state.inlineEdit.type === "employee" &&
                          state.inlineEdit.id === employee.id &&
                          state.inlineEdit.field === "position";
                        const editingSalary =
                          state.inlineEdit &&
                          state.inlineEdit.type === "employee" &&
                          state.inlineEdit.id === employee.id &&
                          state.inlineEdit.field === "salary";
                        return `
                          <tr>
                            <td>${employee.name}</td>
                            <td>${employee.surname}</td>
                            <td>${employee.age}</td>
                            <td>
                              ${
                                editingPosition
                                  ? `<select class="inline-edit" data-action="save-position" data-employee-id="${employee.id}">
                                      ${POSITIONS.map(
                                        (position) =>
                                          `<option value="${position}" ${position === employee.position ? "selected" : ""}>${position}</option>`
                                      ).join("")}
                                    </select>`
                                  : `<button class="link-btn" data-action="edit-position" data-employee-id="${employee.id}">${employee.position}</button>`
                              }
                            </td>
                            <td>
                              ${
                                editingSalary
                                  ? `<input class="inline-edit" type="number" min="0" step="0.01" value="${employee.salary}" data-action="salary-input" data-employee-id="${employee.id}" />`
                                  : `<button class="link-btn" data-action="edit-salary" data-employee-id="${employee.id}">${formatCurrency(
                                      employee.salary
                                    )}</button>`
                              }
                            </td>
                            <td>${formatCurrency(employee.estimatedPayment)}</td>
                            <td>
                              <button class="link-btn" data-action="show-employee-assignments" data-employee-id="${employee.id}">
                                Show Assignments (${employee.assignmentDetails.length}) ${formatNumber(employee.capacityUsed, 1)}/1.5
                              </button>
                            </td>
                            <td class="${employee.projectedIncome >= 0 ? "money-positive" : "money-negative"}">
                              ${formatCurrency(employee.projectedIncome)}
                            </td>
                            <td>
                              <div class="inline-actions">
                                <button class="ghost-btn" data-action="availability" data-employee-id="${employee.id}">Availability</button>
                                <button class="primary-btn" data-action="assign" data-employee-id="${employee.id}" ${
                                  employee.capacityUsed >= 1.5 ? "disabled" : ""
                                }>
                                  Assign
                                </button>
                                <button class="danger-btn" data-action="delete-employee" data-employee-id="${employee.id}">Delete</button>
                              </div>
                            </td>
                          </tr>
                        `;
                      })
                      .join("")
                  : `<tr><td colspan="9"><div class="empty-state">No employees in this month yet.</div></td></tr>`
              }
            </tbody>
          </table>
        </div>
      </section>
    `;
  }

  function renderHeader(view, key, label, filterable = false) {
    return `
      <th>
        <span class="th-actions">
          <span>${label}</span>
          <button class="sort-btn" data-action="sort" data-view="${view}" data-key="${key}">${getSortIcon(
            view,
            key
          )}</button>
          ${
            filterable
              ? `<button class="filter-btn" data-action="open-filter" data-view="${view}" data-key="${key}">⌕</button>`
              : ""
          }
        </span>
      </th>
    `;
  }

  function renderDrawer() {
    if (!state.drawer) {
      return "";
    }
    const isEmployee = state.drawer.type === "employee-form";
    const { values, errors } = state.drawer;
    const disabled =
      Object.keys(
        isEmployee ? validateEmployee(values) : validateProject(values)
      ).length > 0;
    return `
      <div class="drawer-overlay" data-action="close-overlays">
        <aside class="drawer-card" onclick="event.stopPropagation()">
          <div class="drawer-head">
            <div>
              <p class="muted">${getMonthLabel()}</p>
              <h2>${isEmployee ? "Add New Employee" : "Add New Project"}</h2>
            </div>
            <button class="icon-btn" data-action="close-overlays">×</button>
          </div>
          ${
            isEmployee
              ? `
                <div class="field-grid">
                  ${renderField("Name", "name", values.name, errors.name)}
                  ${renderField("Surname", "surname", values.surname, errors.surname)}
                  ${renderField("Date of Birth", "dateOfBirth", values.dateOfBirth, errors.dateOfBirth, "date")}
                  ${renderSelectField("Position", "position", values.position, errors.position, POSITIONS)}
                  ${renderField("Salary", "salary", values.salary, errors.salary, "number", "0.01")}
                </div>
              `
              : `
                <div class="field-grid">
                  ${renderField("Project Name", "projectName", values.projectName, errors.projectName)}
                  ${renderField("Company Name", "companyName", values.companyName, errors.companyName)}
                  ${renderField("Budget", "budget", values.budget, errors.budget, "number", "0.01")}
                  ${renderField("Employee Capacity", "capacity", values.capacity, errors.capacity, "number", "1")}
                </div>
              `
          }
          <div class="form-actions">
            <button class="ghost-btn" data-action="close-overlays">Cancel</button>
            <button class="primary-btn" data-action="submit-drawer" ${disabled ? "disabled" : ""}>Save</button>
          </div>
        </aside>
      </div>
    `;
  }

  function renderField(label, field, value, error, type = "text", step = "") {
    return `
      <div class="field ${error ? "invalid" : ""}">
        <label>${label}</label>
        <input type="${type}" ${step ? `step="${step}"` : ""} value="${value}" data-action="drawer-input" data-field="${field}" />
        <div class="error-text">${error || ""}</div>
      </div>
    `;
  }

  function renderSelectField(label, field, value, error, options) {
    return `
      <div class="field ${error ? "invalid" : ""}">
        <label>${label}</label>
        <select data-action="drawer-input" data-field="${field}">
          <option value="">Select...</option>
          ${options
            .map((option) => `<option value="${option}" ${option === value ? "selected" : ""}>${option}</option>`)
            .join("")}
        </select>
        <div class="error-text">${error || ""}</div>
      </div>
    `;
  }

  function renderModal(data) {
    if (!state.modal) {
      return "";
    }
    if (state.modal.type === "confirm") {
      return `
        <div class="overlay" data-action="close-overlays">
          <div class="modal-card" onclick="event.stopPropagation()">
            <div class="modal-head">
              <div>
                <h2>${state.modal.title}</h2>
                <p class="muted">${state.modal.body}</p>
              </div>
              <button class="icon-btn" data-action="close-overlays">×</button>
            </div>
            <div class="form-actions">
              ${
                state.modal.hideCancel
                  ? ""
                  : `<button class="ghost-btn" data-action="close-overlays">Cancel</button>`
              }
              <button class="${state.modal.hideCancel ? "primary-btn" : "danger-btn"}" data-action="confirm-modal">${
                state.modal.confirmLabel || "Confirm"
              }</button>
            </div>
          </div>
        </div>
      `;
    }
    if (state.modal.type === "project-details") {
      const project = data.projects.find((item) => item.id === state.modal.projectId) || getEntities().projects.find((item) => item.id === state.modal.projectId);
      const rows = project.calculatedAssignments
        .map((assignment) => {
          const revenue = project.revenuePerEffectiveCapacity * assignment.effectiveCapacity;
          const cost = assignment.employee.salary * Math.max(0.5, Number(assignment.capacity));
          const profit = revenue - cost;
          return `
            <tr>
              <td>
                <button class="link-btn" data-action="open-employee-menu" data-employee-id="${assignment.employee.id}">
                  ${assignment.employee.name} ${assignment.employee.surname}
                </button>
              </td>
              <td>${formatNumber(assignment.capacity, 2)}</td>
              <td>${formatNumber(assignment.fit, 2)}</td>
              <td>${assignment.vacationDays.length}</td>
              <td>${formatNumber(assignment.effectiveCapacity, 3)}</td>
              <td>${formatCurrency(revenue)}</td>
              <td>${formatCurrency(cost)}</td>
              <td class="${profit >= 0 ? "money-positive" : "money-negative"}">${formatCurrency(profit)}</td>
              <td>
                <div class="details-actions">
                  <button class="ghost-btn" data-action="edit-assignment" data-employee-id="${assignment.employee.id}" data-project-id="${project.id}">Edit</button>
                  <button class="danger-btn" data-action="unassign" data-employee-id="${assignment.employee.id}" data-project-id="${project.id}">Unassign</button>
                </div>
              </td>
            </tr>
          `;
        })
        .join("");
      return `
        <div class="overlay" data-action="close-overlays">
          <div class="modal-card" onclick="event.stopPropagation()">
            <div class="modal-head">
              <div>
                <p class="muted">${project.companyName}</p>
                <h2>${project.projectName}</h2>
              </div>
              <button class="icon-btn" data-action="close-overlays">×</button>
            </div>
            <div class="table-scroll">
              <table class="mini-table">
                <thead>
                  <tr>
                    <th>Employee</th>
                    <th>Capacity</th>
                    <th>Fit</th>
                    <th>Vacation Days</th>
                    <th>Effective Capacity</th>
                    <th>Revenue</th>
                    <th>Cost</th>
                    <th>Profit</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${rows || `<tr><td colspan="9"><div class="empty-state">No employees assigned yet.</div></td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }
    if (state.modal.type === "employee-details") {
      const employee = data.employees.find((item) => item.id === state.modal.employeeId) || getEntities().employees.find((item) => item.id === state.modal.employeeId);
      const rows = employee.assignmentDetails
        .map(
          (assignment) => `
            <tr>
              <td>
                <button class="link-btn" data-action="open-project-menu" data-project-id="${assignment.project.id}">
                  ${assignment.project.projectName}
                </button>
              </td>
              <td>${formatNumber(assignment.capacity, 2)}</td>
              <td>${formatNumber(assignment.fit, 2)}</td>
              <td>${employee.vacationDays.length}</td>
              <td>${formatNumber(assignment.effectiveCapacity, 3)}</td>
              <td>${formatCurrency(assignment.revenue)}</td>
              <td>${formatCurrency(assignment.cost)}</td>
              <td class="${assignment.profit >= 0 ? "money-positive" : "money-negative"}">${formatCurrency(
                assignment.profit
              )}</td>
              <td>
                <div class="details-actions">
                  <button class="ghost-btn" data-action="edit-assignment" data-employee-id="${employee.id}" data-project-id="${assignment.project.id}">Edit</button>
                  <button class="danger-btn" data-action="unassign" data-employee-id="${employee.id}" data-project-id="${assignment.project.id}">Unassign</button>
                </div>
              </td>
            </tr>
          `
        )
        .join("");
      return `
        <div class="overlay" data-action="close-overlays">
          <div class="modal-card" onclick="event.stopPropagation()">
            <div class="modal-head">
              <div>
                <p class="muted">${employee.position}</p>
                <h2>${employee.name} ${employee.surname}</h2>
              </div>
              <button class="icon-btn" data-action="close-overlays">×</button>
            </div>
            <div class="table-scroll">
              <table class="mini-table">
                <thead>
                  <tr>
                    <th>Project</th>
                    <th>Capacity</th>
                    <th>Fit</th>
                    <th>Vacation Days</th>
                    <th>Effective Capacity</th>
                    <th>Revenue</th>
                    <th>Cost</th>
                    <th>Profit</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${rows || `<tr><td colspan="9"><div class="empty-state">No assignments yet.</div></td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }
    if (state.modal.type === "vacation") {
      const { employees } = data;
      const employee = employees.find((item) => item.id === state.modal.employeeId) || getEntities().employees.find((item) => item.id === state.modal.employeeId);
      const totalWorkingDays = countWorkingDays(state.year, state.month);
      const vacationWorkingDays = state.modal.selectedDays.filter(
        (day) => !isWeekend(state.year, state.month, day)
      ).length;
      const workingDays = totalWorkingDays - vacationWorkingDays;
      const totalDays = getDaysInMonth(state.year, state.month);
      const todayMatches =
        now.getFullYear() === state.year && now.getMonth() === state.month;
      const dayLabels = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const firstWeekday = new Date(state.year, state.month, 1).getDay();
      const cells = [];
      for (let index = 0; index < firstWeekday; index += 1) {
        cells.push(`<div class="calendar-cell" aria-hidden="true"></div>`);
      }
      for (let day = 1; day <= totalDays; day += 1) {
        const weekend = isWeekend(state.year, state.month, day);
        const selected = state.modal.selectedDays.includes(day);
        const today = todayMatches && now.getDate() === day;
        cells.push(`
          <button class="calendar-cell ${weekend ? "weekend" : ""} ${selected ? "selected" : ""} ${today ? "today" : ""}" data-action="toggle-vacation-day" data-day="${day}">
            <strong>${day}</strong>
          </button>
        `);
      }
      return `
        <div class="overlay" data-action="close-overlays">
          <div class="modal-card" onclick="event.stopPropagation()">
            <div class="modal-head">
              <div>
                <p class="muted">${employee.name} ${employee.surname}</p>
                <h2>Availability Calendar</h2>
                <p class="muted">${getMonthLabel()}</p>
              </div>
              <button class="icon-btn" data-action="close-overlays">×</button>
            </div>
            <p><strong>Working Days:</strong> ${workingDays}/${totalWorkingDays} days</p>
            <p><strong>Vacation Days:</strong> ${formatVacationRanges(state.modal.selectedDays)}</p>
            <div class="calendar-grid">
              ${dayLabels.map((label) => `<div class="calendar-label">${label}</div>`).join("")}
              ${cells.join("")}
            </div>
            <div class="form-actions">
              <button class="ghost-btn" data-action="close-overlays">Cancel</button>
              <button class="primary-btn" data-action="save-vacation">Set Vacation</button>
            </div>
          </div>
        </div>
      `;
    }
    if (state.modal.type === "unassign") {
      const { metrics } = state.modal;
      return `
        <div class="overlay" data-action="close-overlays">
          <div class="modal-card" onclick="event.stopPropagation()">
            <div class="modal-head">
              <div>
                <h2>Unassign Employee</h2>
                <p class="muted">${metrics.employee.name} ${metrics.employee.surname} from ${metrics.project.projectName}</p>
              </div>
              <button class="icon-btn" data-action="close-overlays">×</button>
            </div>
            <div class="field-grid single">
              <div class="stat-card">
                <span class="muted">Assigned Capacity</span>
                <strong>${formatNumber(metrics.assignment.capacity, 2)}</strong>
              </div>
              <div class="stat-card">
                <span class="muted">Employee Salary Share</span>
                <strong>${formatCurrency(metrics.assignment.cost)}</strong>
              </div>
              <div class="stat-card">
                <span class="muted">Budget Share</span>
                <strong>${formatCurrency(metrics.assignment.revenue)}</strong>
              </div>
              <div class="stat-card">
                <span class="muted">Employee Estimated Income</span>
                <strong class="${metrics.assignment.profit >= 0 ? "money-positive" : "money-negative"}">${formatCurrency(
                  metrics.assignment.profit
                )}</strong>
              </div>
              <div class="stat-card">
                <span class="muted">Project Capacity Before / After</span>
                <strong>${formatNumber(metrics.beforeProjectCapacity, 2)} / ${formatNumber(
                  metrics.afterProjectCapacity,
                  2
                )}</strong>
              </div>
              <div class="stat-card">
                <span class="muted">Project Income Before / After</span>
                <strong class="${metrics.afterProjectIncome >= 0 ? "money-positive" : "money-negative"}">${formatCurrency(
                  metrics.beforeProjectIncome
                )} / ${formatCurrency(metrics.afterProjectIncome)}</strong>
              </div>
            </div>
            <div class="form-actions">
              <button class="ghost-btn" data-action="close-overlays">Cancel</button>
              <button class="danger-btn" data-action="confirm-unassign">Confirm Unassign</button>
            </div>
          </div>
        </div>
      `;
    }
    if (state.modal.type === "seed") {
      const rows = state.modal.months
        .map(
          (month) => `
            <tr>
              <td>${MONTHS[month.month]} ${month.year}</td>
              <td>${month.projects}</td>
              <td>${month.employees}</td>
              <td class="${month.totalEstimatedIncome >= 0 ? "money-positive" : "money-negative"}">${formatCurrency(
                month.totalEstimatedIncome
              )}</td>
              <td><button class="primary-btn" data-action="seed-from" data-key="${month.key}">Seed</button></td>
            </tr>
          `
        )
        .join("");
      return `
        <div class="overlay" data-action="close-overlays">
          <div class="modal-card" onclick="event.stopPropagation()">
            <div class="modal-head">
              <div>
                <h2>Seed Data</h2>
                <p class="muted">Copy another month into ${getMonthLabel()} and clear vacation days.</p>
              </div>
              <button class="icon-btn" data-action="close-overlays">×</button>
            </div>
            <div class="table-scroll">
              <table class="mini-table">
                <thead>
                  <tr>
                    <th>Month</th>
                    <th>Projects</th>
                    <th>Employees</th>
                    <th>Total Estimated Income</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  ${rows || `<tr><td colspan="5"><div class="empty-state">No other months have data yet.</div></td></tr>`}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      `;
    }
    return "";
  }

  function getFloatingStyle(anchorRect) {
    if (!anchorRect) {
      return `top: 120px; left: 120px;`;
    }
    const padding = 12;
    let top = anchorRect.bottom + window.scrollY + 8;
    let left = anchorRect.left + window.scrollX;
    const maxLeft = window.scrollX + window.innerWidth - 360 - padding;
    const maxTop = window.scrollY + window.innerHeight - 380 - padding;
    left = Math.max(window.scrollX + padding, Math.min(maxLeft, left));
    top = Math.max(window.scrollY + padding, Math.min(maxTop, top));
    return `top:${top}px; left:${left}px;`;
  }

  function renderFloating() {
    if (!state.floating) {
      return "";
    }
    if (state.floating.type === "filter") {
      const column = state.floating.column;
      return `
        <div class="floating-overlay" data-action="close-floating">
          <div class="floating-card" style="${getFloatingStyle(state.floating.anchorRect)}" onclick="event.stopPropagation()">
            <div class="modal-head">
              <div>
                <h2>Filter ${column}</h2>
                <p class="muted">Apply a column filter to the current table.</p>
              </div>
              <button class="icon-btn" data-action="close-floating">×</button>
            </div>
            <div class="table-filter">
              ${
                column === "position"
                  ? `<select data-action="filter-input">
                      <option value="">All positions</option>
                      ${POSITIONS.map(
                        (position) =>
                          `<option value="${position}" ${position === state.floating.value ? "selected" : ""}>${position}</option>`
                      ).join("")}
                    </select>`
                  : `<input type="text" value="${state.floating.value}" data-action="filter-input" data-enter-submit="filter" placeholder="Type to filter..." />`
              }
            </div>
            <div class="form-actions">
              <button class="ghost-btn" data-action="close-floating">Cancel</button>
              <button class="primary-btn" data-action="apply-filter">Apply</button>
            </div>
          </div>
        </div>
      `;
    }
    if (state.floating.type === "assignment") {
      const { employees, projects } = getEntities();
      const employee = employees.find((item) => item.id === state.floating.employeeId);
      const project = projects.find((item) => item.id === state.floating.projectId);
      const projectUsage = project ? project.usedEffectiveCapacity : 0;
      const previousAssignment = state.floating.editingProjectId
        ? employee.assignmentDetails.find(
            (item) => item.projectId === state.floating.editingProjectId
          )
        : null;
      const predicted = employee.capacityUsed - (state.floating.editingProjectId ? Number(employee.assignments.find((item) => item.projectId === state.floating.editingProjectId).capacity) : 0) + Number(state.floating.capacity);
      const effective = state.floating.capacity * state.floating.fit * employee.vacationCoefficient;
      const predictedProjectUsage =
        projectUsage - (previousAssignment ? previousAssignment.effectiveCapacity : 0) + effective;
      const projectWillOverflow = project && predictedProjectUsage > project.capacity;
      return `
        <div class="floating-overlay" data-action="close-floating">
          <div class="floating-card" style="${getFloatingStyle(state.floating.anchorRect)}" onclick="event.stopPropagation()">
            <div class="modal-head">
              <div>
                <p class="muted">${employee.name} ${employee.surname}</p>
                <h2>${state.floating.editingProjectId ? "Edit Assignment" : "Assign Employee"}</h2>
              </div>
              <button class="icon-btn" data-action="close-floating">×</button>
            </div>
            <p class="muted">Current capacity: ${formatNumber(employee.capacityUsed, 1)}/1.5</p>
            <p class="muted">Available: ${formatNumber(1.5 - employee.capacityUsed + (state.floating.editingProjectId ? Number(employee.assignments.find((item) => item.projectId === state.floating.editingProjectId).capacity) : 0), 1)}</p>
            <div class="field-grid single">
              <div class="field ${state.floating.errors.projectId ? "invalid" : ""}">
                <label>Project</label>
                <select data-action="assignment-project">
                  ${projects
                    .map(
                      (item) =>
                        `<option value="${item.id}" ${item.id === state.floating.projectId ? "selected" : ""}>
                          ${item.projectName} (${formatNumber(item.usedEffectiveCapacity, 2)}/${formatNumber(item.capacity, 0)})
                        </option>`
                    )
                    .join("")}
                </select>
                <div class="error-text">${state.floating.errors.projectId || ""}</div>
              </div>
              <div class="slider-row">
                <label>Capacity: ${formatNumber(state.floating.capacity, 1)}</label>
                <input type="range" min="0.1" max="1.5" step="0.1" value="${state.floating.capacity}" data-action="assignment-capacity" />
                <div class="error-text">${state.floating.errors.capacity || ""}</div>
              </div>
              <div class="slider-row">
                <label>Project Fit: ${formatNumber(state.floating.fit, 1)}</label>
                <input type="range" min="0" max="1" step="0.1" value="${state.floating.fit}" data-action="assignment-fit" />
                <div class="error-text">${state.floating.errors.fit || ""}</div>
              </div>
            </div>
            <p><strong>Project capacity:</strong> ${formatNumber(projectUsage, 2)}/${formatNumber(project ? project.capacity : 0, 0)}</p>
            <p><strong>Effective capacity:</strong> ${formatNumber(effective, 3)}</p>
            ${
              projectWillOverflow
                ? `<p class="tag-warning"><strong>Warning:</strong> this assignment exceeds the project capacity (${formatNumber(
                    predictedProjectUsage,
                    2
                  )}/${formatNumber(project.capacity, 0)}).</p>`
                : ""
            }
            <p><strong>Predicted capacity after assignment:</strong> ${formatNumber(predicted, 1)}/1.5</p>
            <div class="form-actions">
              <button class="ghost-btn" data-action="close-floating">Cancel</button>
              <button class="primary-btn" data-action="save-assignment">Save</button>
            </div>
          </div>
        </div>
      `;
    }
    return "";
  }

  function renderActionMenu() {
    if (!state.actionMenu) {
      return "";
    }
    const style = getFloatingStyle(state.actionMenu.anchorRect);
    return `
      <div class="floating-overlay" data-action="close-action-menu">
        <div class="floating-card action-menu" style="${style}" onclick="event.stopPropagation()">
          ${
            state.actionMenu.type === "employee"
              ? `
                <button data-action="go-to-employee" data-employee-id="${state.actionMenu.employeeId}">See at Employees</button>
                <button data-action="menu-unassign" data-employee-id="${state.actionMenu.employeeId}" data-project-id="${state.actionMenu.projectId}">Unassign</button>
              `
              : `
                <button data-action="go-to-project" data-project-id="${state.actionMenu.projectId}">See at Projects</button>
                <button data-action="menu-unassign" data-employee-id="${state.actionMenu.employeeId}" data-project-id="${state.actionMenu.projectId}">Unassign</button>
              `
          }
        </div>
      </div>
    `;
  }

  function renderDrawerOnly() {
    const existing = document.querySelector(".drawer-overlay");
    if (existing) {
      existing.outerHTML = renderDrawer();
      bindEvents();
    }
  }

  function renderModalOnly() {
    const existing = document.querySelector(".overlay");
    if (existing) {
      existing.outerHTML = renderModal(getFilteredAndSorted(state.activeView));
      bindEvents();
    }
  }

  function renderFloatingOnly() {
    const existing = document.querySelector(".floating-overlay");
    if (existing) {
      existing.outerHTML = renderFloating();
      bindEvents();
    }
  }

  function bindEvents() {
    document.querySelectorAll("[data-action]").forEach((element) => {
      if (element.dataset.bound === "true") {
        return;
      }
      element.dataset.bound = "true";
      element.addEventListener("click", handleClick);
      if (["INPUT", "SELECT"].includes(element.tagName)) {
        element.addEventListener("input", handleInput);
        element.addEventListener("change", handleInput);
      }
      if (element.dataset.action === "drawer-input") {
        element.addEventListener("blur", handleDrawerBlur);
      }
      if (element.dataset.enterSubmit === "filter") {
        element.addEventListener("keydown", handleGenericKeydown);
      }
      if (element.dataset.action === "salary-input") {
        element.addEventListener("keydown", handleSalaryKeydown);
        element.addEventListener("blur", handleSalaryBlur);
        setTimeout(() => element.focus(), 0);
      }
    });
    window.removeEventListener("resize", render);
    window.removeEventListener("scroll", render, true);
    if (state.floating && state.floating.type === "assignment") {
      window.addEventListener("resize", render);
      window.addEventListener("scroll", render, true);
    }
  }

  function handleClick(event) {
    const { action } = event.currentTarget.dataset;
    switch (action) {
      case "toggle-sidebar":
        state.sidebarCollapsed = !state.sidebarCollapsed;
        render();
        break;
      case "view-projects":
        switchView("projects");
        break;
      case "view-employees":
        switchView("employees");
        break;
      case "add-project":
        openProjectDrawer();
        break;
      case "add-employee":
        openEmployeeDrawer();
        break;
      case "close-overlays":
        closeOverlays();
        break;
      case "close-floating":
        closeFloating();
        break;
      case "close-action-menu":
        closeActionMenu();
        break;
      case "submit-drawer":
        submitDrawer();
        break;
      case "delete-project":
        confirmDeleteProject(event.currentTarget.dataset.projectId);
        break;
      case "delete-employee":
        confirmDeleteEmployee(event.currentTarget.dataset.employeeId);
        break;
      case "show-project-employees":
        openProjectEmployees(event.currentTarget.dataset.projectId);
        break;
      case "show-employee-assignments":
        openEmployeeAssignments(event.currentTarget.dataset.employeeId);
        break;
      case "availability":
        openVacationCalendar(event.currentTarget.dataset.employeeId);
        break;
      case "toggle-vacation-day":
        toggleVacationDay(Number(event.currentTarget.dataset.day));
        break;
      case "save-vacation":
        saveVacationDays();
        break;
      case "sort":
        setSort(event.currentTarget.dataset.view, event.currentTarget.dataset.key);
        break;
      case "open-filter":
        openFilter(event.currentTarget.getBoundingClientRect(), event.currentTarget.dataset.view, event.currentTarget.dataset.key);
        break;
      case "apply-filter":
        applyFilter();
        break;
      case "remove-filter":
        removeFilter(event.currentTarget.dataset.view, event.currentTarget.dataset.key);
        break;
      case "clear-filters":
        clearAllFilters(event.currentTarget.dataset.view);
        break;
      case "assign":
        openAssignmentPopup(event.currentTarget.dataset.employeeId, event.currentTarget.getBoundingClientRect());
        break;
      case "save-assignment":
        saveAssignment();
        break;
      case "edit-assignment":
        openAssignmentPopup(
          event.currentTarget.dataset.employeeId,
          event.currentTarget.getBoundingClientRect(),
          event.currentTarget.dataset.projectId
        );
        break;
      case "unassign":
      case "menu-unassign":
        openUnassignConfirm(
          event.currentTarget.dataset.employeeId,
          event.currentTarget.dataset.projectId
        );
        break;
      case "confirm-unassign":
        confirmUnassign();
        break;
      case "confirm-modal":
        if (state.modal && typeof state.modal.onConfirm === "function") {
          state.modal.onConfirm();
        }
        break;
      case "edit-position":
        startInlineEdit("employee", event.currentTarget.dataset.employeeId, "position");
        break;
      case "edit-salary":
        startInlineEdit("employee", event.currentTarget.dataset.employeeId, "salary");
        break;
      case "seed-data":
        openSeedModal();
        break;
      case "seed-from":
        seedFromMonth(event.currentTarget.dataset.key);
        break;
      case "open-employee-menu": {
        const employeeId = event.currentTarget.dataset.employeeId;
        const projectId = state.modal.projectId;
        openActionMenu(event.currentTarget.getBoundingClientRect(), {
          type: "employee",
          employeeId,
          projectId
        });
        break;
      }
      case "open-project-menu": {
        const projectId = event.currentTarget.dataset.projectId;
        const employeeId = state.modal.employeeId;
        openActionMenu(event.currentTarget.getBoundingClientRect(), {
          type: "project",
          projectId,
          employeeId
        });
        break;
      }
      case "go-to-employee": {
        const { employees } = getEntities();
        const employee = employees.find((item) => item.id === event.currentTarget.dataset.employeeId);
        navigateToEmployee(employee);
        break;
      }
      case "go-to-project": {
        const { projects } = getEntities();
        const project = projects.find((item) => item.id === event.currentTarget.dataset.projectId);
        navigateToProject(project);
        break;
      }
      default:
        break;
    }
  }

  function handleInput(event) {
    const { action } = event.currentTarget.dataset;
    switch (action) {
      case "drawer-input":
        updateDrawerField(event.currentTarget.dataset.field, event.currentTarget.value);
        break;
      case "filter-input":
        updateFilterValue(event.currentTarget.value);
        if (state.floating && state.floating.column === "position") {
          applyFilter();
        }
        break;
      case "assignment-project":
        updateAssignmentField("projectId", event.currentTarget.value);
        break;
      case "assignment-capacity":
        updateAssignmentField("capacity", event.currentTarget.value);
        break;
      case "assignment-fit":
        updateAssignmentField("fit", event.currentTarget.value);
        break;
      case "save-position":
        saveInlineEdit("employee", event.currentTarget.dataset.employeeId, "position", event.currentTarget.value);
        break;
      case "select-month":
        state.month = Number(event.currentTarget.value);
        render();
        break;
      case "select-year":
        state.year = Number(event.currentTarget.value);
        render();
        break;
      default:
        break;
    }
  }

  function handleGenericKeydown(event) {
    if (event.currentTarget.dataset.enterSubmit === "filter" && event.key === "Enter") {
      applyFilter();
    }
  }

  function handleDrawerBlur(event) {
    updateDrawerField(event.currentTarget.dataset.field, event.currentTarget.value);
  }

  function handleSalaryKeydown(event) {
    if (event.key === "Enter") {
      saveInlineEdit("employee", event.currentTarget.dataset.employeeId, "salary", event.currentTarget.value);
    }
    if (event.key === "Escape") {
      cancelInlineEdit();
    }
  }

  function handleSalaryBlur(event) {
    saveInlineEdit("employee", event.currentTarget.dataset.employeeId, "salary", event.currentTarget.value);
  }

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && (state.drawer || state.modal || state.floating || state.actionMenu)) {
      closeOverlays();
    }
  });

  render();
})();

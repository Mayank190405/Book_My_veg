"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getMbgContactSyncStatus = exports.syncCustomerTiersToMbg = exports.recalculateAllCustomerTiers = exports.getDailyProductReport = exports.triggerFinancialReconciliation = exports.getCustomerDetailedReport = exports.getCustomerSalesAndDueReports = exports.closeShift = exports.getSalesReports = exports.openShift = exports.getDashboardStats = void 0;
const prisma_1 = __importDefault(require("../config/prisma"));
const client_1 = require("@prisma/client");
const dueCalculationService_1 = require("../services/dueCalculationService");
const customerTierService_1 = require("../services/customerTierService");
const mbgContactSyncService_1 = require("../services/mbgContactSyncService");
/**
 * Global Admin & Regional Hub Intelligence
 */
const getDashboardStats = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c;
    const role = (_a = req.user) === null || _a === void 0 ? void 0 : _a.role;
    const queryLocationId = req.query.locationId;
    const locationId = queryLocationId || ((_b = req.user) === null || _b === void 0 ? void 0 : _b.locationId); // Filter for STORE_ADMIN or explicit locationId query
    const isGlobal = (role === "ADMIN" || role === "SUPER_ADMIN") && !queryLocationId;
    // Safety check: Regional users must have a location assigned
    if (!isGlobal && !locationId) {
        console.error(`[DASHBOARD-FAIL] Regional user ${(_c = req.user) === null || _c === void 0 ? void 0 : _c.userId} (${role}) has no locationId assigned.`);
        return res.json({
            metrics: { revenue: 0, todayRevenue: 0, totalRevenue: 0, expenses: 0, orders: 0, todayOrders: 0, totalOrders: 0, customers: 0, stores: 0 },
            stores: [], trending: [], customers: [], activeShift: null
        });
    }
    try {
        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
        const thirtyDaysAgo = new Date(now.getTime() - (30 * 24 * 60 * 60 * 1000));
        // 1. Get Core Metrics (Today vs All-time)
        const [todayOrdersCount, todayRevenue, totalOrdersCount, totalRevenue, totalCustomers, totalStores, totalExpenses] = yield Promise.all([
            prisma_1.default.order.count({
                where: Object.assign(Object.assign({}, (isGlobal ? {} : { locationId })), { status: { notIn: ["CANCELLED", "FAILED"] }, createdAt: { gte: startOfToday } })
            }),
            prisma_1.default.order.aggregate({
                where: Object.assign(Object.assign({}, (isGlobal ? {} : { locationId })), { status: { notIn: ["CANCELLED", "FAILED"] }, createdAt: { gte: startOfToday } }),
                _sum: { totalAmount: true }
            }),
            prisma_1.default.order.count({
                where: Object.assign(Object.assign({}, (isGlobal ? {} : { locationId })), { status: { notIn: ["CANCELLED", "FAILED"] } })
            }),
            prisma_1.default.order.aggregate({
                where: Object.assign(Object.assign({}, (isGlobal ? {} : { locationId })), { status: { notIn: ["CANCELLED", "FAILED"] } }),
                _sum: { totalAmount: true }
            }),
            prisma_1.default.user.count({ where: { role: "USER" } }),
            prisma_1.default.location.count(),
            prisma_1.default.storeExpense.aggregate({
                where: Object.assign({}, (isGlobal ? {} : { locationId })),
                _sum: { amount: true }
            })
        ]);
        // 2. Performance by Store (Revenue Leaderboard)
        let storePerformance = [];
        if (isGlobal) {
            storePerformance = yield prisma_1.default.location.findMany({
                select: {
                    id: true,
                    name: true,
                    slug: true,
                    _count: {
                        select: { orders: { where: { status: { not: "CANCELLED" } } } }
                    },
                    orders: {
                        where: { status: { not: "CANCELLED" } },
                        select: { totalAmount: true }
                    },
                    expenses: {
                        select: { amount: true }
                    }
                }
            });
            storePerformance = storePerformance.map(store => {
                const revenue = store.orders.reduce((sum, o) => sum + Number(o.totalAmount), 0);
                const expenses = store.expenses.reduce((sum, e) => sum + Number(e.amount), 0);
                return {
                    id: store.id,
                    name: store.name,
                    slug: store.slug,
                    orderCount: store._count.orders,
                    revenue,
                    expenses,
                    profit: revenue - expenses
                };
            }).sort((a, b) => b.profit - a.profit);
        }
        // 3. Trending Products per Location
        const trendingProducts = yield prisma_1.default.orderItem.groupBy({
            by: ['productId'],
            where: Object.assign(Object.assign({}, (isGlobal ? {} : { locationId })), { order: { status: { not: "CANCELLED" } } }),
            _sum: { quantity: true },
            orderBy: { _sum: { quantity: 'desc' } },
            take: 5
        });
        const trendingProductDetails = yield Promise.all(trendingProducts.map((p) => __awaiter(void 0, void 0, void 0, function* () {
            const details = yield prisma_1.default.product.findUnique({
                where: { id: p.productId },
                select: { name: true, sku: true, images: true }
            });
            return Object.assign(Object.assign({}, details), { sales: p._sum.quantity });
        })));
        // 4. Top Customers (Global only or Location specific)
        const topCustomers = yield prisma_1.default.order.groupBy({
            by: ['userId'],
            where: Object.assign(Object.assign({}, (isGlobal ? {} : { locationId })), { status: { not: "CANCELLED" } }),
            _sum: { totalAmount: true },
            _count: { userId: true },
            orderBy: { _sum: { totalAmount: 'desc' } },
            take: 5
        });
        const topCustomerDetails = yield Promise.all(topCustomers.map((c) => __awaiter(void 0, void 0, void 0, function* () {
            const details = yield prisma_1.default.user.findUnique({
                where: { id: c.userId },
                select: { name: true, phone: true }
            });
            return Object.assign(Object.assign({}, details), { totalSpend: c._sum.totalAmount, orderCount: c._count.userId });
        })));
        // 5. Active Shift Summary (For Regional Managers / POS Operators)
        let activeShift = null;
        if (!isGlobal && locationId) {
            activeShift = yield prisma_1.default.cashierShift.findFirst({
                where: { locationId, status: "OPEN" },
                orderBy: { startTime: 'desc' },
                include: { staff: { select: { name: true } } }
            });
            if (activeShift) {
                // Calculate current available cash
                const posCashSales = yield prisma_1.default.payment.aggregate({
                    where: {
                        method: "CASH",
                        status: "SUCCESS",
                        order: {
                            locationId,
                            createdAt: { gte: activeShift.startTime }
                        }
                    },
                    _sum: { amount: true }
                });
                const expenses = yield prisma_1.default.storeExpense.aggregate({
                    where: {
                        locationId,
                        createdAt: { gte: activeShift.startTime }
                    },
                    _sum: { amount: true }
                });
                activeShift.currentEstimatedCash = Number(activeShift.openingCash) +
                    Number(posCashSales._sum.amount || 0) -
                    Number(expenses._sum.amount || 0);
            }
            else {
                // Return last closed shift info for balance continuity
                const lastShift = yield prisma_1.default.cashierShift.findFirst({
                    where: { locationId, status: "CLOSED" },
                    orderBy: { endTime: 'desc' }
                });
                activeShift = lastShift ? Object.assign(Object.assign({}, lastShift), { isHistorical: true }) : null;
            }
        }
        res.json({
            metrics: {
                revenue: Number(todayRevenue._sum.totalAmount || 0),
                todayRevenue: Number(todayRevenue._sum.totalAmount || 0),
                totalRevenue: Number(totalRevenue._sum.totalAmount || 0),
                expenses: Number(totalExpenses._sum.amount || 0),
                orders: todayOrdersCount,
                todayOrders: todayOrdersCount,
                totalOrders: totalOrdersCount,
                customers: totalCustomers,
                stores: totalStores
            },
            stores: storePerformance,
            trending: trendingProductDetails,
            customers: topCustomerDetails,
            activeShift
        });
    }
    catch (error) {
        next(error);
    }
});
exports.getDashboardStats = getDashboardStats;
/**
 * POS Shift Management Operations
 */
const openShift = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    let { openingCash, notes, openingDenominations } = req.body;
    const staffId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId;
    const locationId = (_b = req.user) === null || _b === void 0 ? void 0 : _b.locationId;
    if (!notes)
        notes = "";
    if (!staffId || !locationId)
        return res.status(401).json({ message: "Store context required" });
    try {
        const existing = yield prisma_1.default.cashierShift.findFirst({
            where: { locationId, status: "OPEN" }
        });
        if (existing)
            return res.status(400).json({ message: "A shift is already open at this location" });
        // User mentioned "record will be from last closing sales shift"
        // If openingCash is NOT provided, try to fetch it from the last closed shift
        let finalOpeningCash = openingCash;
        if (openingCash === undefined || openingCash === null || openingCash === "") {
            const lastShift = yield prisma_1.default.cashierShift.findFirst({
                where: { locationId, status: "CLOSED" },
                orderBy: { endTime: 'desc' }
            });
            finalOpeningCash = (lastShift === null || lastShift === void 0 ? void 0 : lastShift.closingCash) || 0;
        }
        // Sanitize staffId for virtual hub logins to prevent FK violations
        const prismaStaffId = (staffId && !staffId.startsWith("STORE_")) ? staffId : undefined;
        const shift = yield prisma_1.default.cashierShift.create({
            data: {
                staffId: prismaStaffId,
                locationId,
                openingCash: new client_1.Prisma.Decimal(finalOpeningCash),
                openingDenominations: openingDenominations || null,
                currentDenominations: openingDenominations || null,
                status: "OPEN",
                notes: notes + ((staffId === null || staffId === void 0 ? void 0 : staffId.startsWith("STORE_")) ? ` [Virtual Access: ${staffId}]` : "")
            }
        });
        res.status(201).json(shift);
    }
    catch (error) {
        next(error);
    }
});
exports.openShift = openShift;
/**
 * Advanced Sales Monitoring & Reports
 */
const getSalesReports = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    const role = (_a = req.user) === null || _a === void 0 ? void 0 : _a.role;
    const userLocationId = (_b = req.user) === null || _b === void 0 ? void 0 : _b.locationId;
    const isGlobal = role === "ADMIN" || role === "SUPER_ADMIN";
    try {
        const { locationId, startDate, endDate, channel, paymentMethod, isCredit, paymentStatus } = req.query;
        // Base where clause
        const where = {
            status: { not: "CANCELLED" }
        };
        // 1. Role-based Location Scoping
        if (!isGlobal) {
            where.locationId = userLocationId;
        }
        else if (locationId) {
            where.locationId = locationId;
        }
        // 2. Date Filtering
        if (startDate || endDate) {
            where.createdAt = {};
            if (startDate) {
                const s = new Date(startDate);
                s.setHours(0, 0, 0, 0);
                where.createdAt.gte = s;
            }
            if (endDate) {
                const e = new Date(endDate);
                e.setHours(23, 59, 59, 999);
                where.createdAt.lte = e;
            }
        }
        // 3. Channel Filter (WEB / POS)
        if (channel) {
            where.channel = channel;
        }
        // 4. Payment Type Logic
        if (isCredit !== undefined && isCredit !== "") {
            if (isCredit === "true") {
                // Credit or Due: order isCredit is true OR order isPaid is false (outstanding dues)
                where.OR = [
                    { isCredit: true },
                    { isPaid: false }
                ];
            }
            else {
                // Paid/Settled: isPaid is true AND isCredit is false
                where.isPaid = true;
                where.isCredit = false;
            }
        }
        // 5. Payment Method & Status through payments relation
        if (paymentMethod || paymentStatus) {
            let methodFilter = undefined;
            if (paymentMethod === "ONLINE") {
                methodFilter = { in: ["ONLINE", "CARD", "UPI", "NB", "WALLET", "NET_BANKING", "JUSPAY_REFUND"] };
            }
            else if (paymentMethod === "CASH") {
                methodFilter = { in: ["CASH", "LIQUID_CASH"] };
            }
            else if (paymentMethod === "COD") {
                methodFilter = { in: ["COD", "CASH_ON_DELIVERY"] };
            }
            else if (paymentMethod) {
                methodFilter = paymentMethod;
            }
            where.payments = {
                some: Object.assign(Object.assign({}, (methodFilter ? { method: methodFilter } : {})), (paymentStatus ? { status: paymentStatus } : {}))
            };
        }
        else if (paymentStatus) {
            where.paymentStatus = paymentStatus;
        }
        const summaryOnly = req.query.summaryOnly === "true";
        const includeItems = req.query.includeItems === "true";
        const limitParam = req.query.limit ? Number(req.query.limit) : undefined;
        const take = limitParam && Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 10000) : undefined;
        const orderSelect = {
            id: true,
            createdAt: true,
            status: true,
            channel: true,
            totalAmount: true,
            discountAmount: true,
            isCredit: true,
            isPaid: true,
            paymentStatus: true,
            location: { select: { name: true } },
            user: { select: { name: true, phone: true } },
            payments: {
                select: {
                    method: true,
                    status: true,
                    amount: true,
                    denominations: true
                }
            }
        };
        if (includeItems) {
            orderSelect.items = {
                select: {
                    productId: true,
                    quantity: true,
                    sellingPrice: true,
                    product: {
                        select: {
                            name: true,
                            inventory: {
                                select: {
                                    locationId: true,
                                    currentStock: true
                                }
                            }
                        }
                    }
                }
            };
        }
        // Compute aggregates directly in PostgreSQL + fetch lightweight orders in parallel
        const [channelGroups, paymentGroups, dueOrders, orders] = yield Promise.all([
            prisma_1.default.order.groupBy({
                by: ["channel"],
                where,
                _count: { _all: true },
                _sum: { totalAmount: true }
            }),
            prisma_1.default.payment.groupBy({
                by: ["method"],
                where: {
                    status: "SUCCESS",
                    order: where
                },
                _sum: { amount: true }
            }),
            prisma_1.default.order.findMany({
                where: {
                    AND: [
                        where,
                        { OR: [{ isCredit: true }, { isPaid: false }] }
                    ]
                },
                select: {
                    totalAmount: true,
                    payments: {
                        where: { status: "SUCCESS" },
                        select: { amount: true }
                    }
                }
            }),
            summaryOnly
                ? Promise.resolve([])
                : prisma_1.default.order.findMany(Object.assign(Object.assign({ where, orderBy: { createdAt: "desc" } }, (take ? { take } : {})), { select: orderSelect }))
        ]);
        const byChannel = {};
        let totalOrders = 0;
        let totalRevenue = 0;
        for (const group of channelGroups) {
            const count = group._count._all;
            const amount = Number(group._sum.totalAmount || 0);
            totalOrders += count;
            totalRevenue += amount;
            byChannel[group.channel] = amount;
        }
        const byMethod = {};
        for (const group of paymentGroups) {
            byMethod[group.method] = Number(group._sum.amount || 0);
        }
        let totalDue = 0;
        for (const order of dueOrders) {
            const paidAmount = order.payments.reduce((sum, p) => sum + Number(p.amount), 0);
            const remainingDue = Number(order.totalAmount) - paidAmount;
            if (remainingDue > 0) {
                totalDue += remainingDue;
            }
        }
        const summary = {
            totalOrders,
            totalRevenue,
            totalDue,
            byChannel,
            byMethod
        };
        res.json({
            summary,
            orders
        });
    }
    catch (error) {
        next(error);
    }
});
exports.getSalesReports = getSalesReports;
const closeShift = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    const { closingCash, notes, closingDenominations } = req.body;
    const staffId = (_a = req.user) === null || _a === void 0 ? void 0 : _a.userId;
    const locationId = (_b = req.user) === null || _b === void 0 ? void 0 : _b.locationId;
    try {
        const activeShift = yield prisma_1.default.cashierShift.findFirst({
            where: { locationId, status: "OPEN" }
        });
        if (!activeShift)
            return res.status(404).json({ message: "No active shift found" });
        // Calculate expected cash: Opening Cash + POS Sales (Cash method) - Store Expenses
        const posCashSales = yield prisma_1.default.payment.aggregate({
            where: {
                method: "CASH",
                status: "SUCCESS",
                order: {
                    locationId,
                    createdAt: { gte: activeShift.startTime }
                }
            },
            _sum: { amount: true }
        });
        const expenses = yield prisma_1.default.storeExpense.aggregate({
            where: {
                locationId,
                createdAt: { gte: activeShift.startTime }
            },
            _sum: { amount: true }
        });
        const expectedCash = Number(activeShift.openingCash) +
            Number(posCashSales._sum.amount || 0) -
            Number(expenses._sum.amount || 0);
        const closedShift = yield prisma_1.default.cashierShift.update({
            where: { id: activeShift.id },
            data: {
                status: "CLOSED",
                endTime: new Date(),
                closingCash: new client_1.Prisma.Decimal(closingCash),
                closingDenominations: closingDenominations || null,
                currentDenominations: closingDenominations || null,
                expectedCash: new client_1.Prisma.Decimal(expectedCash),
                notes: (activeShift.notes ? activeShift.notes + " | " : "") + (notes || "")
            }
        });
        res.json({ message: "Shift closed and reconciled", shift: closedShift });
    }
    catch (error) {
        next(error);
    }
});
exports.closeShift = closeShift;
/**
 * Customer Detailed Sales & Outstanding Dues Report
 */
const getCustomerSalesAndDueReports = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    const role = (_a = req.user) === null || _a === void 0 ? void 0 : _a.role;
    const userLocationId = (_b = req.user) === null || _b === void 0 ? void 0 : _b.locationId;
    const isGlobal = role === "ADMIN" || role === "SUPER_ADMIN";
    try {
        const { locationId, startDate, endDate, search, channel, tier = "ALL", dueFilter = "ALL", page = "1", limit = "10", sortBy = "totalDue", sortOrder = "desc" } = req.query;
        const pageNum = parseInt(page) || 1;
        const limitNum = parseInt(limit) || 10;
        const searchStr = search ? String(search) : undefined;
        const locId = locationId ? String(locationId) : undefined;
        const startStr = startDate ? String(startDate) : undefined;
        const endStr = endDate ? String(endDate) : undefined;
        const channelStr = channel ? String(channel) : undefined;
        const dueFilterStr = String(dueFilter);
        const sortByStr = String(sortBy);
        const sortOrderStr = String(sortOrder);
        // Build target location filter
        let targetLocationId = undefined;
        if (!isGlobal) {
            targetLocationId = userLocationId;
        }
        else if (locId) {
            targetLocationId = locId;
        }
        // Fetch users matching search query
        const cleanDigits = searchStr ? searchStr.replace(/\D/g, "") : "";
        const userWhere = searchStr ? {
            OR: [
                { name: { contains: searchStr, mode: "insensitive" } },
                { phone: { contains: searchStr } },
                ...(cleanDigits ? [{ phone: { contains: cleanDigits } }] : []),
                { email: { contains: searchStr, mode: "insensitive" } },
                { orders: { some: { id: { contains: searchStr, mode: "insensitive" } } } }
            ]
        } : {};
        const users = yield prisma_1.default.user.findMany({
            where: userWhere,
            select: {
                id: true,
                name: true,
                phone: true,
                email: true,
                customerTier: true,
                averageOrderValue: true,
                createdAt: true,
                orders: {
                    where: {
                        status: { notIn: ["CANCELLED", "FAILED"] }
                    },
                    select: {
                        id: true,
                        totalAmount: true,
                        paymentStatus: true,
                        isPaid: true,
                        status: true,
                        createdAt: true,
                        channel: true,
                        locationId: true,
                        payments: {
                            where: { status: "SUCCESS" },
                            select: {
                                amount: true,
                                method: true,
                                createdAt: true
                            }
                        },
                        location: {
                            select: { name: true }
                        }
                    }
                }
            }
        });
        // Compute aggregates in-memory
        const customerReports = users.map(user => {
            const allOrders = user.orders;
            const startDateObj = startStr ? (() => { const s = new Date(startStr); s.setHours(0, 0, 0, 0); return s; })() : null;
            const endDateObj = endStr ? (() => { const e = new Date(endStr); e.setHours(23, 59, 59, 999); return e; })() : null;
            // Filter orders for spend/count stats if date range / location / channel specified
            const dateFilteredOrders = allOrders.filter(o => {
                if (channelStr && o.channel !== channelStr)
                    return false;
                if (targetLocationId && o.locationId !== targetLocationId)
                    return false;
                if (startDateObj && o.createdAt < startDateObj)
                    return false;
                if (endDateObj && o.createdAt > endDateObj)
                    return false;
                return true;
            });
            const orderCount = dateFilteredOrders.length;
            const totalSpend = dateFilteredOrders.reduce((sum, o) => sum + Number(o.totalAmount), 0);
            // Calculate total paid across date-filtered orders
            const totalPaid = dateFilteredOrders.reduce((sum, o) => {
                const orderPaid = o.payments.reduce((pSum, p) => pSum + Number(p.amount), 0);
                return sum + orderPaid;
            }, 0);
            // 🛡️ Calculate outstanding due: if date/channel/location filter is active, calculate due for filtered orders (e.g. Current Day Due)
            const targetDueOrders = (startStr || endStr || channelStr || targetLocationId) ? dateFilteredOrders : allOrders;
            const totalDue = targetDueOrders.reduce((sum, o) => {
                const isSettled = o.isPaid || o.paymentStatus === "COMPLETED" || o.paymentStatus === "PAID" || o.paymentStatus === "SETTLED" || o.status === "CANCELLED" || o.status === "FAILED";
                if (!isSettled) {
                    const paid = o.payments.reduce((pSum, p) => pSum + Number(p.amount), 0);
                    const due = Number(o.totalAmount) - paid;
                    return sum + (due > 0 ? due : 0);
                }
                return sum;
            }, 0);
            const lastVisit = allOrders.length > 0
                ? allOrders.reduce((latest, o) => o.createdAt > latest ? o.createdAt : latest, allOrders[0].createdAt)
                : null;
            // Get store locations user has shopped at
            const storesList = Array.from(new Set(allOrders.map(o => { var _a; return (_a = o.location) === null || _a === void 0 ? void 0 : _a.name; }).filter(Boolean)));
            const lifetimeOrderCount = allOrders.length;
            const lifetimeTotalSpend = allOrders.reduce((sum, o) => sum + Number(o.totalAmount), 0);
            const computedAvg = lifetimeOrderCount > 0
                ? Math.round((lifetimeTotalSpend / lifetimeOrderCount) * 100) / 100
                : Number(user.averageOrderValue || 0);
            const customerTier = lifetimeOrderCount > 0
                ? (0, customerTierService_1.calculateCustomerTier)(computedAvg)
                : (user.customerTier || "REGULAR");
            return {
                id: user.id,
                name: user.name || "Walk-in Guest",
                phone: user.phone,
                email: user.email || "N/A",
                createdAt: user.createdAt,
                customerTier,
                averageOrderValue: computedAvg,
                orderCount,
                totalSpend,
                totalPaid,
                totalDue,
                lastVisit,
                stores: storesList
            };
        });
        // If date range is specified (e.g. TODAY), filter out accounts with 0 orders and 0 due in that period
        let filteredReports = customerReports;
        if (startStr || endStr) {
            filteredReports = filteredReports.filter(c => c.orderCount > 0 || c.totalDue > 0);
        }
        // Apply dueFilter
        if (dueFilterStr === "HAS_DUE") {
            filteredReports = filteredReports.filter(c => c.totalDue > 0);
        }
        else if (dueFilterStr === "NO_DUE") {
            filteredReports = filteredReports.filter(c => c.totalDue === 0);
        }
        // Compute tier breakdown before applying tier filter so filter pills show live counts
        const tierBreakdown = filteredReports.reduce((acc, c) => {
            const t = c.customerTier || "REGULAR";
            acc[t] = (acc[t] || 0) + 1;
            return acc;
        }, { DIAMOND: 0, GOLDEN: 0, SILVER: 0, PREMIUM: 0, REGULAR: 0 });
        const tierStr = String(tier || "ALL").toUpperCase();
        if (tierStr !== "ALL") {
            filteredReports = filteredReports.filter(c => c.customerTier === tierStr);
        }
        // Apply Sorting
        filteredReports.sort((a, b) => {
            let valA = a[sortByStr];
            let valB = b[sortByStr];
            if (valA === null || valA === undefined)
                return sortOrderStr === "desc" ? 1 : -1;
            if (valB === null || valB === undefined)
                return sortOrderStr === "desc" ? -1 : 1;
            if (typeof valA === "string") {
                return sortOrderStr === "desc"
                    ? valB.localeCompare(valA)
                    : valA.localeCompare(valB);
            }
            else if (valA instanceof Date) {
                return sortOrderStr === "desc"
                    ? valB.getTime() - valA.getTime()
                    : valA.getTime() - valB.getTime();
            }
            else {
                return sortOrderStr === "desc"
                    ? valB - valA
                    : valA - valB;
            }
        });
        // Calculate global summary for the filtered subset
        const globalSummary = filteredReports.reduce((acc, c) => {
            acc.totalSpend += c.totalSpend;
            acc.totalPaid += c.totalPaid;
            acc.totalDue += c.totalDue;
            if (c.totalDue > 0)
                acc.customersWithDue += 1;
            return acc;
        }, {
            totalSpend: 0,
            totalPaid: 0,
            totalDue: 0,
            customerCount: filteredReports.length,
            customersWithDue: 0,
            tierBreakdown
        });
        // Paginate
        const totalCustomers = filteredReports.length;
        const totalPages = Math.ceil(totalCustomers / limitNum);
        const paginatedReports = filteredReports.slice((pageNum - 1) * limitNum, pageNum * limitNum);
        res.json({
            summary: globalSummary,
            customers: paginatedReports,
            pagination: {
                page: pageNum,
                limit: limitNum,
                totalCustomers,
                totalPages
            }
        });
    }
    catch (error) {
        next(error);
    }
});
exports.getCustomerSalesAndDueReports = getCustomerSalesAndDueReports;
/**
 * Customer Detailed Ledger & Bill-wise Due Report
 */
const getCustomerDetailedReport = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b, _c, _d;
    const role = (_a = req.user) === null || _a === void 0 ? void 0 : _a.role;
    const userLocationId = (_b = req.user) === null || _b === void 0 ? void 0 : _b.locationId;
    const isGlobal = role === "ADMIN" || role === "SUPER_ADMIN";
    const { customerId } = req.params;
    try {
        const { locationId, startDate, endDate, channel } = req.query;
        const locId = locationId ? String(locationId) : undefined;
        const startStr = startDate ? String(startDate) : undefined;
        const endStr = endDate ? String(endDate) : undefined;
        const channelStr = channel ? String(channel) : undefined;
        const custId = String(customerId);
        // Build target location filter
        let targetLocationId = undefined;
        if (!isGlobal) {
            targetLocationId = userLocationId;
        }
        else if (locId) {
            targetLocationId = locId;
        }
        const customer = yield prisma_1.default.user.findUnique({
            where: { id: custId },
            include: {
                addresses: {
                    where: { isDefault: true },
                    take: 1
                }
            }
        });
        if (!customer) {
            return res.status(404).json({ message: "Customer not found." });
        }
        // Fetch all orders and payments chronologically
        const orders = yield prisma_1.default.order.findMany({
            where: Object.assign(Object.assign(Object.assign({ userId: custId, status: { notIn: ["CANCELLED", "FAILED"] } }, (channelStr ? { channel: channelStr } : {})), (targetLocationId ? { locationId: targetLocationId } : {})), (startStr || endStr ? {
                createdAt: Object.assign(Object.assign({}, (startStr ? { gte: new Date(startStr) } : {})), (endStr ? { lte: new Date(endStr) } : {}))
            } : {})),
            include: {
                payments: true,
                location: { select: { name: true } },
                staff: { select: { name: true } }
            },
            orderBy: { createdAt: "asc" }
        });
        // Fetch all successful customer payments (including direct account settlements)
        const allCustomerPayments = yield prisma_1.default.payment.findMany({
            where: {
                OR: [
                    { orderId: { in: orders.map((o) => o.id) } },
                    { order: { userId: custId } }
                ]
            },
            orderBy: { createdAt: "asc" }
        });
        const events = [];
        const processedPaymentIds = new Set();
        orders.forEach((order) => {
            var _a, _b;
            // Charge Event for the Order itself
            events.push({
                type: "CHARGE",
                date: order.createdAt,
                id: `charge_${order.id}`,
                referenceId: order.id,
                description: `POS Order Checkout #${order.id.slice(0, 8).toUpperCase()}${((_a = order.location) === null || _a === void 0 ? void 0 : _a.name) ? ` at ${order.location.name}` : ''}`,
                amount: Number(order.totalAmount),
                details: {
                    channel: order.channel,
                    status: order.status,
                    staffName: (_b = order.staff) === null || _b === void 0 ? void 0 : _b.name
                }
            });
            // Payment Events for valid payments associated with this order
            order.payments.filter((p) => (0, dueCalculationService_1.isValidPaymentRecord)(p)).forEach((payment) => {
                processedPaymentIds.add(payment.id);
                events.push({
                    type: "PAYMENT",
                    date: payment.createdAt,
                    id: `payment_${payment.id}`,
                    referenceId: order.id,
                    description: `Payment for Order #${order.id.slice(0, 8).toUpperCase()} via ${payment.method || "ONLINE"}`,
                    amount: Number(payment.amount),
                    details: {
                        method: payment.method,
                        transactionId: payment.transactionId
                    }
                });
            });
        });
        // Add any account settlement payments that were not attached directly to orders
        allCustomerPayments.forEach((p) => {
            if (!processedPaymentIds.has(p.id) && (0, dueCalculationService_1.isValidPaymentRecord)(p)) {
                processedPaymentIds.add(p.id);
                events.push({
                    type: "PAYMENT",
                    date: p.createdAt,
                    id: `payment_${p.id}`,
                    referenceId: p.orderId || custId,
                    description: `Account Settlement via ${p.method || "ONLINE"}`,
                    amount: Number(p.amount),
                    details: {
                        method: p.method,
                        transactionId: p.transactionId
                    }
                });
            }
        });
        // Compute running balance with deterministic tie-breaking and high precision Decimal arithmetic
        const reconResult = (0, dueCalculationService_1.calculateChronologicalLedger)(events);
        // Construct detailed bill-wise due list using unified authoritative due rules
        const billWiseDues = orders
            .map((o) => {
            var _a, _b;
            const dueRes = (0, dueCalculationService_1.calculateOrderDue)(o);
            if (!dueRes.isEligible || dueRes.dueAmount <= 0)
                return null;
            return {
                id: o.id,
                createdAt: o.createdAt,
                locationName: ((_a = o.location) === null || _a === void 0 ? void 0 : _a.name) || "Global",
                staffName: ((_b = o.staff) === null || _b === void 0 ? void 0 : _b.name) || "N/A",
                totalAmount: dueRes.totalAmount,
                paidAmount: dueRes.paidAmount,
                remainingDue: dueRes.dueAmount,
                paymentStatus: o.paymentStatus,
                status: o.status
            };
        })
            .filter((b) => b !== null);
        const lastVisit = orders.length > 0 ? orders[orders.length - 1].createdAt : null;
        res.json({
            customer: Object.assign(Object.assign({}, customer), { address: ((_d = (_c = customer.addresses) === null || _c === void 0 ? void 0 : _c[0]) === null || _d === void 0 ? void 0 : _d.fullAddress) || customer.profileAddress || "N/A" }),
            summary: {
                totalOrders: orders.length,
                totalSpend: reconResult.totalSpend,
                totalPaid: reconResult.totalPaid,
                outstandingDue: reconResult.outstandingDue,
                lastVisit
            },
            ledger: [...reconResult.ledger].reverse(), // Return in reverse chronological order for easy page view
            billWiseDues
        });
    }
    catch (error) {
        next(error);
    }
});
exports.getCustomerDetailedReport = getCustomerDetailedReport;
/**
 * Trigger Automated or Manual Ledger Financial Audit & Reconciliation
 */
const triggerFinancialReconciliation = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        const { commit = false } = req.body || {};
        const { runFinancialAuditAndReconciliation } = yield Promise.resolve().then(() => __importStar(require("../scripts/reconcileFinancialLedger")));
        const result = yield runFinancialAuditAndReconciliation(Boolean(commit));
        res.json(result);
    }
    catch (error) {
        next(error);
    }
});
exports.triggerFinancialReconciliation = triggerFinancialReconciliation;
/**
 * Daily Product-Wise Sales & Inventory Report
 */
const getDailyProductReport = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    const { date, locationId, categoryId, search } = req.query;
    const caller = req.user;
    try {
        const targetDate = date ? new Date(String(date)) : new Date();
        const startOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0, 0);
        const endOfDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 23, 59, 59, 999);
        let targetLocationId = locationId && locationId !== "ALL" ? String(locationId) : caller === null || caller === void 0 ? void 0 : caller.locationId;
        if ((caller === null || caller === void 0 ? void 0 : caller.role) === "ADMIN" || (caller === null || caller === void 0 ? void 0 : caller.role) === "SUPER_ADMIN") {
            if (locationId === "ALL" || !locationId) {
                targetLocationId = undefined; // All stores
            }
        }
        // 1. Fetch Products
        const productWhere = { isActive: true };
        if (categoryId && categoryId !== "ALL") {
            productWhere.categoryId = String(categoryId);
        }
        if (search) {
            const q = String(search).trim();
            productWhere.OR = [
                { name: { contains: q, mode: 'insensitive' } },
                { sku: { contains: q, mode: 'insensitive' } }
            ];
        }
        const products = yield prisma_1.default.product.findMany({
            where: productWhere,
            include: {
                category: { select: { id: true, name: true } },
                inventory: targetLocationId ? { where: { locationId: targetLocationId } } : true,
                variants: { select: { id: true, name: true, price: true } }
            },
            orderBy: { name: "asc" }
        });
        // 2. Fetch OrderItems on this date
        const orderItems = yield prisma_1.default.orderItem.findMany({
            where: {
                order: Object.assign({ createdAt: { gte: startOfDay, lte: endOfDay }, status: { notIn: ["CANCELLED", "FAILED"] } }, (targetLocationId ? { locationId: targetLocationId } : {}))
            },
            select: {
                productId: true,
                variantId: true,
                quantity: true,
                sellingPrice: true
            }
        });
        // 3. Fetch Received PO items on this date
        const poItems = yield prisma_1.default.purchaseOrderItem.findMany({
            where: {
                purchaseOrder: Object.assign({ createdAt: { gte: startOfDay, lte: endOfDay }, status: { in: ["RECEIVED", "PARTIALLY_RECEIVED", "APPROVED", "ORDERED"] } }, (targetLocationId ? { locationId: targetLocationId } : {}))
            },
            select: {
                productId: true,
                variantId: true,
                receivedQty: true,
                approvedQty: true,
                requestedQty: true,
                buyingPrice: true
            }
        });
        // 4. Fetch Mortality Logs on this date
        const mortalityLogs = yield prisma_1.default.mortalityLog.findMany({
            where: Object.assign({ createdAt: { gte: startOfDay, lte: endOfDay } }, (targetLocationId ? { locationId: targetLocationId } : {})),
            select: {
                productId: true,
                quantity: true,
                totalLoss: true
            }
        });
        // Group aggregation maps
        const salesMap = new Map();
        orderItems.forEach(item => {
            const current = salesMap.get(item.productId) || { qty: 0, revenue: 0 };
            const q = Number(item.quantity);
            const r = q * Number(item.sellingPrice);
            salesMap.set(item.productId, { qty: current.qty + q, revenue: current.revenue + r });
        });
        const inwardMap = new Map();
        poItems.forEach(item => {
            const current = inwardMap.get(item.productId) || { qty: 0, cost: 0 };
            const q = Number(item.receivedQty || item.approvedQty || item.requestedQty || 0);
            const c = q * Number(item.buyingPrice || 0);
            inwardMap.set(item.productId, { qty: current.qty + q, cost: current.cost + c });
        });
        const mortalityMap = new Map();
        mortalityLogs.forEach(log => {
            const current = mortalityMap.get(log.productId) || { qty: 0, loss: 0 };
            const q = Number(log.quantity);
            const l = Number(log.totalLoss);
            mortalityMap.set(log.productId, { qty: current.qty + q, loss: current.loss + l });
        });
        let totalRevenueSum = 0;
        let totalSoldUnitsSum = 0;
        let totalInwardedUnitsSum = 0;
        let totalLossSum = 0;
        const report = products.map(product => {
            var _a;
            const currentStock = product.inventory.reduce((acc, inv) => acc + Number(inv.currentStock || 0), 0);
            const sales = salesMap.get(product.id) || { qty: 0, revenue: 0 };
            const inward = inwardMap.get(product.id) || { qty: 0, cost: 0 };
            const mortality = mortalityMap.get(product.id) || { qty: 0, loss: 0 };
            // Opening stock estimated
            const openingStock = Math.max(0, currentStock + sales.qty + mortality.qty - inward.qty);
            totalRevenueSum += sales.revenue;
            totalSoldUnitsSum += sales.qty;
            totalInwardedUnitsSum += inward.qty;
            totalLossSum += mortality.loss;
            const avgSellingPrice = sales.qty > 0 ? Number((sales.revenue / sales.qty).toFixed(2)) : Number(product.basePrice || 0);
            return {
                id: product.id,
                name: product.name,
                sku: product.sku || "N/A",
                category: ((_a = product.category) === null || _a === void 0 ? void 0 : _a.name) || "Uncategorized",
                weightUnit: product.weightUnit,
                basePrice: Number(product.basePrice || 0),
                openingStock: Number(openingStock.toFixed(2)),
                inwardedQty: Number(inward.qty.toFixed(2)),
                soldQty: Number(sales.qty.toFixed(2)),
                revenue: Number(sales.revenue.toFixed(2)),
                mortalityQty: Number(mortality.qty.toFixed(2)),
                mortalityLoss: Number(mortality.loss.toFixed(2)),
                closingStock: Number(currentStock.toFixed(2)),
                avgSellingPrice
            };
        });
        res.json({
            date: targetDate.toISOString().split("T")[0],
            locationId: targetLocationId || "ALL",
            report,
            totals: {
                totalProducts: report.length,
                totalRevenue: Number(totalRevenueSum.toFixed(2)),
                totalSoldUnits: Number(totalSoldUnitsSum.toFixed(2)),
                totalInwardedUnits: Number(totalInwardedUnitsSum.toFixed(2)),
                totalMortalityLoss: Number(totalLossSum.toFixed(2))
            }
        });
    }
    catch (error) {
        next(error);
    }
});
exports.getDailyProductReport = getDailyProductReport;
const recalculateAllCustomerTiers = (_req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        yield (0, customerTierService_1.ensureAndBackfillCustomerTiers)();
        const counts = yield prisma_1.default.user.groupBy({
            by: ["customerTier"],
            _count: { _all: true }
        });
        res.json({ success: true, message: "Customer tiers recalculated for all customers", counts });
    }
    catch (error) {
        next(error);
    }
});
exports.recalculateAllCustomerTiers = recalculateAllCustomerTiers;
const syncCustomerTiersToMbg = (req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    var _a, _b;
    try {
        const tier = ((_a = req.body) === null || _a === void 0 ? void 0 : _a.tier) || ((_b = req.query) === null || _b === void 0 ? void 0 : _b.tier);
        yield (0, customerTierService_1.ensureAndBackfillCustomerTiers)();
        const result = yield mbgContactSyncService_1.mbgContactSyncService.startBulkSync({
            tier: tier ? String(tier) : undefined
        });
        res.json({
            success: true,
            started: result.started,
            status: result.status,
            message: result.started
                ? `Started syncing ${result.status.total} customer(s) to MBG ChatHub`
                : "MBG customer sync is already in progress"
        });
    }
    catch (error) {
        next(error);
    }
});
exports.syncCustomerTiersToMbg = syncCustomerTiersToMbg;
const getMbgContactSyncStatus = (_req, res, next) => __awaiter(void 0, void 0, void 0, function* () {
    try {
        res.json({ success: true, status: mbgContactSyncService_1.mbgContactSyncService.getSyncStatus() });
    }
    catch (error) {
        next(error);
    }
});
exports.getMbgContactSyncStatus = getMbgContactSyncStatus;

"use strict";
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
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
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
Object.defineProperty(exports, "__esModule", { value: true });
var dotenv_1 = require("dotenv");
(0, dotenv_1.config)({ path: ".env.local" });
var CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME;
var API_KEY = process.env.CLOUDINARY_API_KEY;
var API_SECRET = process.env.CLOUDINARY_API_SECRET;
var MODEL_FOLDER = process.env.CLOUDINARY_MODEL_FOLDER;
var DEFAULT_VOLUME_CM3 = Number(process.env.SEED_DEFAULT_VOLUME_CM3 || 135);
var SERVICE_FEE_KOBO = 180000;
function validateEnvironment() {
    var missing = [
        ["CLOUDINARY_CLOUD_NAME", CLOUD_NAME],
        ["CLOUDINARY_API_KEY", API_KEY],
        ["CLOUDINARY_API_SECRET", API_SECRET],
        ["CLOUDINARY_MODEL_FOLDER", MODEL_FOLDER],
        ["DATABASE_URL", process.env.DATABASE_URL],
    ]
        .filter(function (_a) {
        var value = _a[1];
        return !value;
    })
        .map(function (_a) {
        var key = _a[0];
        return key;
    });
    if (missing.length) {
        throw new Error("Missing environment variables: ".concat(missing.join(", ")));
    }
    if (!Number.isFinite(DEFAULT_VOLUME_CM3) || DEFAULT_VOLUME_CM3 <= 0) {
        throw new Error("SEED_DEFAULT_VOLUME_CM3 must be a positive number.");
    }
}
function slugify(value) {
    return value
        .toLowerCase()
        .replace(/\.glb$/i, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
}
function getProductTitle(asset) {
    var filename = asset.display_name ||
        asset.original_filename ||
        asset.public_id.split("/").pop() ||
        "3D Model";
    return filename
        .replace(/\.glb$/i, "")
        .replace(/[-_]+/g, " ")
        .replace(/\b\w/g, function (letter) { return letter.toUpperCase(); });
}
function fetchCloudinaryModels() {
    return __awaiter(this, void 0, void 0, function () {
        var endpoint, auth, folder, expression, assets, nextCursor, response, error, data;
        return __generator(this, function (_a) {
            switch (_a.label) {
                case 0:
                    endpoint = "https://api.cloudinary.com/v1_1/".concat(CLOUD_NAME, "/resources/search");
                    auth = Buffer.from("".concat(API_KEY, ":").concat(API_SECRET)).toString("base64");
                    folder = MODEL_FOLDER.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
                    expression = "asset_folder=\"".concat(folder, "\" AND format=glb");
                    assets = [];
                    _a.label = 1;
                case 1: return [4 /*yield*/, fetch(endpoint, {
                        method: "POST",
                        headers: {
                            Authorization: "Basic ".concat(auth),
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify(__assign({ expression: expression, sort_by: [{ public_id: "asc" }], max_results: 500 }, (nextCursor ? { next_cursor: nextCursor } : {}))),
                    })];
                case 2:
                    response = _a.sent();
                    if (!!response.ok) return [3 /*break*/, 4];
                    return [4 /*yield*/, response.text()];
                case 3:
                    error = _a.sent();
                    throw new Error("Cloudinary API error (".concat(response.status, "): ").concat(error));
                case 4: return [4 /*yield*/, response.json()];
                case 5:
                    data = (_a.sent());
                    assets.push.apply(assets, data.resources.filter(function (asset) { return asset.format.toLowerCase() === "glb" && asset.secure_url; }));
                    nextCursor = data.next_cursor;
                    console.log("Retrieved ".concat(assets.length, " GLB models..."));
                    _a.label = 6;
                case 6:
                    if (nextCursor) return [3 /*break*/, 1];
                    _a.label = 7;
                case 7: return [2 /*return*/, assets];
            }
        });
    });
}
function seed() {
    return __awaiter(this, void 0, void 0, function () {
        var _a, db, productsTable, assets, inserted, _i, assets_1, asset, title, slug, product;
        return __generator(this, function (_b) {
            switch (_b.label) {
                case 0:
                    validateEnvironment();
                    return [4 /*yield*/, Promise.all([
                            Promise.resolve().then(function () { return require("../db"); }),
                            Promise.resolve().then(function () { return require("../db/schema"); }),
                        ])];
                case 1:
                    _a = _b.sent(), db = _a[0].db, productsTable = _a[1].productsTable;
                    console.log("Fetching models from Cloudinary folder: ".concat(MODEL_FOLDER));
                    return [4 /*yield*/, fetchCloudinaryModels()];
                case 2:
                    assets = _b.sent();
                    if (!assets.length) {
                        console.log("No GLB models found in the specified Cloudinary folder.");
                        return [2 /*return*/];
                    }
                    console.log("Found ".concat(assets.length, " GLB models. Starting database seed..."));
                    inserted = 0;
                    _i = 0, assets_1 = assets;
                    _b.label = 3;
                case 3:
                    if (!(_i < assets_1.length)) return [3 /*break*/, 6];
                    asset = assets_1[_i];
                    title = getProductTitle(asset);
                    slug = "axion-".concat(slugify(asset.public_id));
                    product = {
                        slug: slug,
                        title: title,
                        description: "".concat(title, " from the Axion Labs 3D model collection. Explore the interactive model, configure your preferred print options, and request a physical 3D print."),
                        category: "3D models",
                        modelUrl: asset.secure_url,
                        volumeCm3: DEFAULT_VOLUME_CM3.toFixed(3),
                        serviceFeeKobo: SERVICE_FEE_KOBO,
                        published: true,
                        updatedAt: new Date(),
                    };
                    return [4 /*yield*/, db
                            .insert(productsTable)
                            .values(product)
                            .onConflictDoUpdate({
                            target: productsTable.slug,
                            set: {
                                title: product.title,
                                description: product.description,
                                category: product.category,
                                modelUrl: product.modelUrl,
                                volumeCm3: product.volumeCm3,
                                serviceFeeKobo: product.serviceFeeKobo,
                                published: true,
                                updatedAt: new Date(),
                            },
                        })];
                case 4:
                    _b.sent();
                    inserted++;
                    console.log("\u2713 Seeded: ".concat(title));
                    _b.label = 5;
                case 5:
                    _i++;
                    return [3 /*break*/, 3];
                case 6:
                    console.log("\n--------------------------------");
                    console.log("Axion Labs store seeding complete");
                    console.log("Models processed: ".concat(inserted));
                    console.log("--------------------------------");
                    return [2 /*return*/];
            }
        });
    });
}
seed().catch(function (error) {
    console.error("Store seeding failed:", error);
    process.exitCode = 1;
});

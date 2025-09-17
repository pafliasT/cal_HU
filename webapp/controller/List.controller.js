sap.ui.define([
    "./BaseController",
    "sap/ui/model/json/JSONModel",
    "sap/ui/model/Filter",
    "sap/ui/model/Sorter",
    "sap/ui/model/FilterOperator",
    "sap/m/GroupHeaderListItem",
    "sap/ui/Device",
    "sap/ui/core/Fragment",
    "sap/m/Dialog",
    "sap/m/Button",
    "sap/m/Label",
    "sap/m/Input",
    "sap/m/MessageToast",
    'sap/m/MessageBox',
    "sap/m/library",
    "../model/formatter"
], function (BaseController, JSONModel, Filter, Sorter, FilterOperator, GroupHeaderListItem, Device, Fragment, Dialog, Button, Label, Input, MessageToast, MessageBox, mobileLibrary, formatter) {
    "use strict";
    // shortcut for sap.m.ButtonType
    var ButtonType = mobileLibrary.ButtonType;

    // shortcut for sap.m.DialogType
    var DialogType = mobileLibrary.DialogType;

    return BaseController.extend("zfpp_snr_hu.controller.List", {

        formatter: formatter,

        /* =========================================================== */
        /* lifecycle methods                                           */
        /* =========================================================== */

        /**
         * Called when the list controller is instantiated. It sets up the event handling for the list/detail communication and other lifecycle tasks.
         * @public
         */
        onInit: function () {
            // Control state model
            var oList = this.byId("list"),
                oViewModel = this._createViewModel(),
                // Put down list's original value for busy indicator delay,
                // so it can be restored later on. Busy handling on the list is
                // taken care of by the list itself.
                iOriginalBusyDelay = oList.getBusyIndicatorDelay();


            this._oList = oList;
            // keeps the filter and search state
            this._oListFilterState = {
                aFilter: [],
                aSearch: []
            };

            this.setModel(oViewModel, "listView");
            // Make sure, busy indication is showing immediately so there is no
            // break after the busy indication for loading the view's meta data is
            // ended (see promise 'oWhenMetadataIsLoaded' in AppController)
            oList.attachEventOnce("updateFinished", function () {
                // Restore original busy indicator delay for the list
                oViewModel.setProperty("/delay", iOriginalBusyDelay);
            });

            this.getView().addEventDelegate({
                onBeforeFirstShow: function () {
                    this.getOwnerComponent().oListSelector.setBoundMasterList(oList);
                }.bind(this)
            });
            this.getRouter().getRoute("list").attachPatternMatched(this._onMasterMatched, this);
            this.getRouter().attachBypassed(this.onBypassed, this);
        },

        /* =========================================================== */
        /* event handlers                                              */
        /* =========================================================== */

        /**
         * After list data is available, this handler method updates the
         * list counter
         * @param {sap.ui.base.Event} oEvent the update finished event
         * @public
         */
        onUpdateFinished: function (oEvent) {
            // update the list object counter after new data is loaded
            this._updateListItemCount(oEvent.getParameter("total"));
            var oInput1 = this.getView().byId("searchField");
            oInput1.focus();
            //            if (this._oList.getBinding("items").getLength() == 1 ) {
            //                var oList = oEvent.getSource();
            //				var aItems = oList.getItems();
            //                this._showDetail(aItems[0] || oEvent.getSource());
            //			   }
        },

        onDelete: function (oEvent) {
            var oList = oEvent.getSource(),
                oItem = oEvent.getParameter("listItem"),
                sPath = oItem.getProperty("title");

            // after deletion put the focus back to the list
            oList.attachEventOnce("updateFinished", oList.focus, oList);

            // send a delete filter to the odata service
            for (let i = 0; i < this._oListFilterState.aSearch.length; i++) {
                if (this._oListFilterState.aSearch[i].oValue1 == sPath) {
                    this._oListFilterState.aSearch.splice(i, 1);
                }
            }
            this._applyFilterSearch();
        },

        /**
         * Event handler for the list search field. Applies current
         * filter value and triggers a new search. If the search field's
         * 'refresh' button has been pressed, no new search is triggered
         * and the list binding is refresh instead.
         * @param {sap.ui.base.Event} oEvent the search event
         * @public
         */
        onSearch: function (oEvent) {
            if (oEvent.getParameters().refreshButtonPressed) {
                // Search field's 'refresh' button has been pressed.
                // This is visible if you select any list item.
                // In this case no new search is triggered, we only
                // refresh the list binding.
                this._oListFilterState.aSearch = [];
                this.onRefresh();
                return;
            }
            this.getModel().setSizeLimit(1000); //Set the size limit to 1000
            //            var sQuery = oEvent.getParameter("query");
            var sQuery = oEvent.getSource().getValue();
            var oInput1 = oEvent.getSource();
            oInput1.setValue("");
            if (sQuery) {
                //                this._oListFilterState.aSearch = [new Filter("Huident", FilterOperator.Contains, sQuery)];
                this._oListFilterState.aSearch.push(new Filter("Huident", FilterOperator.EQ, sQuery));
            } else {
                // .        Not refreshed at blank but on refresh button                
                //                this._oListFilterState.aSearch = [];
            }
            this._applyFilterSearch();

        },

        /**
         * Event handler for refresh event. Keeps filter, sort
         * and group settings and refreshes the list binding.
         * @public
         */
        onRefresh: function () {
            this._applyFilterSearch(); //Add a refresh to filter
            this._oList.getBinding("items").refresh();
            this._oList.ObjectListItem.Object.BaseController
        },

        /**
         * Event handler for the filter, sort and group buttons to open the ViewSettingsDialog.
         * @param {sap.ui.base.Event} oEvent the button press event
         * @public
         */
        onOpenViewSettings: function (oEvent) {
            var sDialogTab = "filter";
            if (oEvent.getSource() instanceof sap.m.Button) {
                var sButtonId = oEvent.getSource().getId();
                if (sButtonId.match("sort")) {
                    sDialogTab = "sort";
                } else if (sButtonId.match("group")) {
                    sDialogTab = "group";
                }
            }
            // load asynchronous XML fragment
            if (!this.byId("viewSettingsDialog")) {
                Fragment.load({
                    id: this.getView().getId(),
                    name: "zfpp_snr_hu.view.ViewSettingsDialog",
                    controller: this
                }).then(function (oDialog) {
                    // connect dialog to the root view of this component (models, lifecycle)
                    this.getView().addDependent(oDialog);
                    oDialog.addStyleClass(this.getOwnerComponent().getContentDensityClass());
                    oDialog.open(sDialogTab);
                }.bind(this));
            } else {
                this.byId("viewSettingsDialog").open(sDialogTab);
            }
        },

        /**
         * Event handler called when ViewSettingsDialog has been confirmed, i.e.
         * has been closed with 'OK'. In the case, the currently chosen filters, sorters or groupers
         * are applied to the list, which can also mean that they
         * are removed from the list, in case they are
         * removed in the ViewSettingsDialog.
         * @param {sap.ui.base.Event} oEvent the confirm event
         * @public
         */
        onConfirmViewSettingsDialog: function (oEvent) {

            this._applySortGroup(oEvent);
        },

        /**
         * Apply the chosen sorter and grouper to the list
         * @param {sap.ui.base.Event} oEvent the confirm event
         * @private
         */
        _applySortGroup: function (oEvent) {
            var mParams = oEvent.getParameters(),
                sPath,
                bDescending,
                aSorters = [];

            sPath = mParams.sortItem.getKey();
            bDescending = mParams.sortDescending;
            aSorters.push(new Sorter(sPath, bDescending));
            this._oList.getBinding("items").sort(aSorters);
        },

        /**
         * Event handler for the list selection event
         * @param {sap.ui.base.Event} oEvent the list selectionChange event
         * @public
         */
        onSelectionChange: function (oEvent) {
            var oList = oEvent.getSource(),
                bSelected = oEvent.getParameter("selected");

            // skip navigation when deselecting an item in multi selection mode
            if (!(oList.getMode() === "MultiSelect" && !bSelected)) {
                // get the list item, either from the listItem parameter or from the event's source itself (will depend on the device-dependent mode).
                this._showDetail(oEvent.getParameter("listItem") || oEvent.getSource());
            }
        },

        /**
         * Event handler for the bypassed event, which is fired when no routing pattern matched.
         * If there was an object selected in the list, that selection is removed.
         * @public
         */
        onBypassed: function () {
            this._oList.removeSelections(true);
        },

        /**
         * Used to create GroupHeaders with non-capitalized caption.
         * These headers are inserted into the list to
         * group the list's items.
         * @param {Object} oGroup group whose text is to be displayed
         * @public
         * @returns {sap.m.GroupHeaderListItem} group header with non-capitalized caption.
         */
        createGroupHeader: function (oGroup) {
            return new GroupHeaderListItem({
                title: oGroup.text,
                upperCase: false
            });
        },

        /**
         * Event handler for navigating back.
         * We navigate back in the browser history
         * @public
         */
        onNavBack: function () {
            // eslint-disable-next-line sap-no-history-manipulation
            history.go(-1);
        },

        /* =========================================================== */
        /* begin: internal methods                                     */
        /* =========================================================== */


        _createViewModel: function () {
            return new JSONModel({
                isFilterBarVisible: false,
                filterBarLabel: "",
                delay: 0,
                title: this.getResourceBundle().getText("listTitleCount", [0]),
                noDataText: this.getResourceBundle().getText("listListNoDataText"),
                sortBy: "Huident",
                groupBy: "None"
            });
        },

        _onMasterMatched: function () {
            //Set the layout property of the FCL control to 'OneColumn'
            this.getModel("appView").setProperty("/layout", "OneColumn");
        },

        /**
         * Shows the selected item on the detail page
         * On phones a additional history entry is created
         * @param {sap.m.ObjectListItem} oItem selected Item
         * @private
         */
        _showDetail: function (oItem) {
            var bReplace = !Device.system.phone;
            // set the layout property of FCL control to show two columns
            this.getModel("appView").setProperty("/layout", "TwoColumnsMidExpanded");
            this.getRouter().navTo("object", {
                objectId: oItem.getBindingContext().getProperty("Huident")
            }, bReplace);
        },

        /**
         * Sets the item count on the list header
         * @param {integer} iTotalItems the total number of items in the list
         * @private
         */
        _updateListItemCount: function (iTotalItems) {
            var sTitle;
            // only update the counter if the length is final
            if (this._oList.getBinding("items").isLengthFinal()) {
                sTitle = this.getResourceBundle().getText("listTitleCount", [iTotalItems]);
                this.getModel("listView").setProperty("/title", sTitle);
            }
        },

        /**
         * Internal helper method to apply both filter and search state together on the list binding
         * @private
         */
        _applyFilterSearch: function () {
            var aFilters = this._oListFilterState.aSearch.concat(this._oListFilterState.aFilter),
                oViewModel = this.getModel("listView");
            this._oList.getBinding("items").filter(aFilters, "Application");
            // changes the noDataText of the list in case there are no filter results
            if (aFilters.length !== 0) {
                oViewModel.setProperty("/noDataText", this.getResourceBundle().getText("listListNoDataWithFilterOrSearchText"));
            } else if (this._oListFilterState.aSearch.length > 0) {
                // only reset the no data text to default when no new search was triggered
                oViewModel.setProperty("/noDataText", this.getResourceBundle().getText("listListNoDataText"));
            }
        },

        /**
         * Internal helper method that sets the filter bar visibility property and the label's caption to be shown
         * @param {string} sFilterBarText the selected filter value
         * @private
         */
        _updateFilterBar: function (sFilterBarText) {
            var oViewModel = this.getModel("listView");
            oViewModel.setProperty("/isFilterBarVisible", (this._oListFilterState.aFilter.length > 0));
            oViewModel.setProperty("/filterBarLabel", this.getResourceBundle().getText("listFilterBarText", [sFilterBarText]));
        },
        onPress: function () {
            if (!this.oSubmitDialog) {
                this.oSubmitDialog = new Dialog({
                    type: DialogType.Message,
                    title: "Transfer",
                    content: [
                        new Label({
                            text: "Process type",
                            labelFor: "ProcType"
                        }),
                        new Input({
                            maxLength: 4,
                            id: "ProcType",
                            value: "3040",
                        }),
                        new Label({
                            text: "Destination BIN",
                            labelFor: "DestBIN"
                        }),
                        new Input({
                            maxLength: 20,
                            id: "DestBIN",
                            placeholder: "Insert destination BIN",
                            liveChange: function (oEvent) {
                                var sText = oEvent.getParameter("value");
                                this.oSubmitDialog.getBeginButton().setEnabled(sText.length > 0);
                            }.bind(this)
                        }),
                        new Label({
                            text: "Destination HU",
                            labelFor: "DestHU"
                        }),
                        new Input({
                            maxLength: 20,
                            id: "DestHU",
                            placeholder: "Insert destination HU",
                            liveChange: function (oEvent) {
                                var sText = oEvent.getParameter("value");
                                this.oSubmitDialog.getBeginButton().setEnabled(sText.length > 0);
                            }.bind(this)
                        }),
                    ],
                    beginButton: new Button({
                        type: ButtonType.Emphasized,
                        text: "Save",
                        enabled: false,
                        press: function (oEvent) {
                            var oEntry = {};
                            oEntry.Movement = {};
                            var oCore = sap.ui.getCore();
                            //                          var oContext = this.byId("lineItemsList").getBinding("items").oContext;
                            var oContext = this._oList.getBinding("items");
                            var aItems = this._oList.getItems();
                            for (let i = 0; i < aItems.length; i++) {
                                oEntry.Huident = aItems[i].getProperty("title");
                                //                           oEntry.Huident = oContext.getProperty("Huident");
                                //                           oEntry.Lgnum = oContext.getProperty("Lgnum");
                                oEntry.Movement.Nlpla = oCore.byId("DestBIN").getValue();
                                oEntry.Movement.Procty = oCore.byId("ProcType").getValue();
                                oEntry.Movement.Nlenr = oCore.byId("DestHU").getValue();
                                //Pass the data to the ODATA model
                                var odataModel = new sap.ui.model.odata.ODataModel(oContext.oModel.sServiceUrl, false);
                                odataModel.update(oContext.sPath + "('" + oEntry.Huident + "')", oEntry, null, function () {
                                    MessageToast.show('HU moved in: ' + oEntry.Movement.Nlpla + oEntry.Movement.Nlenr);
                                }, function (error) {
                                    var varerrxml = jQuery.parseXML(error.response.body);
                                    var oXMLMsg = varerrxml.querySelector("message");
                                    MessageBox.error(oXMLMsg.textContent);
                                });
                            }
                            this.oSubmitDialog.close();
                            this.oSubmitDialog.destroy();
                            this.oSubmitDialog = null;
                        }.bind(this)
                    }),
                    endButton: new Button({
                        text: "Cancel",
                        press: function () {
                            this.oSubmitDialog.close();
                            this.oSubmitDialog.destroy();
                            this.oSubmitDialog = null;
                        }.bind(this)
                    })
                });
            }

            this.oSubmitDialog.open();
        },
        onPress_p: function () {
            var odataModelHUp = new sap.ui.model.odata.ODataModel("/sap/opu/odata/scwm/PACK_OUTBDLV_SRV/", false);
            var oEntryHU = {};
            oEntryHU.Workstation = "Y999";
            var oCore = sap.ui.getCore();
            var oContext = this._oList.getBinding("items");
            var aItems = this._oList.getItems();
            for (let i = 0; i < aItems.length; i++) {
                oEntryHU.Bin = aItems[i].getBindingContext().getProperty("Lgpla");
                oEntryHU.Lgnum = aItems[i].getBindingContext().getProperty("Lgnum");
                oEntryHU.Nlenr = aItems[i].getProperty("title");
                odataModelHUp.callFunction("/Print", // function import name
                    "POST", // http method
                    {
                        "Bin": oEntryHU.Bin,
                        "Lgnum": oEntryHU.Lgnum,
                        "HUId": oEntryHU.Nlenr,
                        "Workstation": oEntryHU.Workstation
                    }, // function import parameters
                    null,
                    null,
                    null);
            }
        },
        onPress_m: function () {
            if (!this.oSubmitDialog_m) {
                this.oSubmitDialog_m = new Dialog({
                    type: DialogType.Message,
                    title: "Post change",
                    content: [
                        new Label({
                            text: "Material code",
                            labelFor: "Matcode"
                        }),
                        new Input({
                            maxLength: 20,
                            id: "Matcode",
                            placeholder: "Insert new code for material",
                            liveChange: function (oEvent) {
                                var sText = oEvent.getParameter("value");
                                this.oSubmitDialog_m.getBeginButton().setEnabled(sText.length > 0);
                            }.bind(this)
                        }),
                        new Label({
                            text: "New batch",
                            labelFor: "Batch"
                        }),
                        new Input({
                            maxLength: 20,
                            id: "Batch",
                            placeholder: "Insert new batch",
                            liveChange: function (oEvent) {
                                var sText = oEvent.getParameter("value");
                                this.oSubmitDialog_m.getBeginButton().setEnabled(sText.length > 0);
                            }.bind(this)
                        }),
                        new Label({
                            text: "Stock type",
                            labelFor: "Stocktype"
                        }),
                        new Input({
                            maxLength: 2,
                            id: "Stocktype",
                            placeholder: "Insert stock type like F1, F3, etc..",
                            liveChange: function (oEvent) {
                                var sText = oEvent.getParameter("value");
                                this.oSubmitDialog_m.getBeginButton().setEnabled(sText.length > 0);
                            }.bind(this)
                        }),
                    ],
                    beginButton: new Button({
                        type: ButtonType.Emphasized,
                        text: "Save",
                        enabled: false,
                        press: function (oEvent) {
                            var oEntry = {};
                            oEntry.Transfer = {};
                            var oCore = sap.ui.getCore();
                            //                          var oContext = this.byId("lineItemsList").getBinding("items").oContext;
                            var oContext = this._oList.getBinding("items");
                            var aItems = this._oList.getItems();
                            for (let i = 0; i < aItems.length; i++) {
                                oEntry.Huident = aItems[i].getProperty("title");
                                //                          oEntry.Huident = oContext.getProperty("Huident");
                                //                          oEntry.Lgnum = oContext.getProperty("Lgnum");
                                oEntry.Transfer.Matnr = oCore.byId("Matcode").getValue();
                                oEntry.Transfer.Charg = oCore.byId("Batch").getValue();
                                oEntry.Transfer.Stctp = oCore.byId("Stocktype").getValue();
                                //Pass the data to the ODATA model
                                var odataModel = new sap.ui.model.odata.ODataModel(oContext.oModel.sServiceUrl, false);
                                odataModel.update(oContext.sPath + "('" + oEntry.Huident + "')", oEntry, null, function () {
                                    MessageToast.show('HU changed');
                                }, function (error) {
                                    var varerrxml = jQuery.parseXML(error.response.body);
                                    var oXMLMsg = varerrxml.querySelector("message");
                                    MessageBox.error(oXMLMsg.textContent);
                                });
                            }
                            this.oSubmitDialog_m.close();
                            this.oSubmitDialog_m.destroy();
                            this.oSubmitDialog_m = null;
                        }.bind(this)
                    }),
                    endButton: new Button({
                        text: "Cancel",
                        press: function () {
                            this.oSubmitDialog_m.close();
                            this.oSubmitDialog_m.destroy();
                            this.oSubmitDialog_m = null;
                        }.bind(this)
                    })
                });
            }

            this.oSubmitDialog_m.open();
        },

        onAdd: function () {
            // Helper: enable Save only when both inputs have values
            const toggleSaveButton = () => {
                // const destBin = sap.ui.getCore().byId("DestBIN")?.getValue()?.trim() || "";
                const destHu = sap.ui.getCore().byId("DestHU")?.getValue()?.trim() || "";
                this.oHuDialog?.getBeginButton()?.setEnabled(destHu.length > 0);
            };

            if (!this.oHuDialog) {
                this.oHuDialog = new sap.m.Dialog({
                    type: sap.m.DialogType.Message,
                    title: "HU + ",
                    content: [
                        new sap.m.Label({ text: "Destination BIN", labelFor: "DestBIN" }),
                        new sap.m.Input({
                            id: "DestBIN",
                            maxLength: 20,
                            placeholder: "Insert destination BIN"
                            // liveChange: toggleSaveButton
                        }),
                        new sap.m.Label({ text: "Destination HU", labelFor: "DestHU" }),
                        new sap.m.Input({
                            id: "DestHU",
                            maxLength: 20,
                            placeholder: "Insert destination HU",
                            liveChange: toggleSaveButton
                        })
                    ],
                    beginButton: new sap.m.Button({
                        type: sap.m.ButtonType.Emphasized,
                        text: "Save",
                        enabled: false,
                        press: function () {
                            const oCore = sap.ui.getCore();
                            const destBin = oCore.byId("DestBIN").getValue().trim() ?? '';
                            const destHu = oCore.byId("DestHU").getValue().trim() ?? '';

                            const oListBinding = this._oList?.getBinding("items");
                            const oModel = oListBinding ? oListBinding.getModel() : this.getView().getModel();
                            if (!oModel?.read) {
                                sap.m.MessageBox.error("OData model not found.");
                                return;
                            }

                            let aHuIds = [];
                            if (oListBinding) {
                                const aCtxs = oListBinding.getContexts(0, oListBinding.getLength());
                                aHuIds = aCtxs.map(ctx => ctx.getProperty("Huident") || ctx.getProperty("title")).filter(Boolean);
                            } else if (this._oList) {
                                aHuIds = this._oList.getItems().map(it => it.getProperty("title")).filter(Boolean);
                            }
                            if (!aHuIds.length) {
                                sap.m.MessageBox.warning("No HUs found to process.");
                                return;
                            }


                            // const PROP_DEST_BIN = "ZBIN_TARGET";
                            // const PROP_DEST_HU = "ZHU_TARGET";
                            // const PROP_HU_CSV = "A_HU_IDS";

                            // const esc = s => String(s).replace(/'/g, "''");
                            // const huCsv = aHuIds.map(esc).join(",");

                            // const sFilter =
                            //     `${PROP_DEST_BIN} eq '${esc(destBin)}' and ` +
                            //     `${PROP_DEST_HU} eq '${esc(destHu)}' and ` +
                            //     `${PROP_HU_CSV} eq '${esc(huCsv)}'`;

                            this.getView().setBusy(true);
                            const csv = (aHuIds || [])
                                .map(x => String(x).trim())
                                .filter(Boolean)
                                .join(",");

                            if (!csv) {
                                sap.m.MessageBox.error("No HU IDs provided.");
                                this.getView().setBusy(false);
                                return;
                            }

                            // 2) Build the single-entity path (MERGE requires a key predicate)
                            // 👉 Replace KeyName/KeyValue with your entity's actual key(s)
                            const sPath = oModel.createKey("/MergeHuSet", {
                                ZBIN_TARGET: destBin
                            });

                            // 3) Build payload (CSV string for A_HU_IDS)
                            const payload = {
                                ZBIN_TARGET: destBin,
                                ZHU_TARGET: destHu,
                                A_HU_IDS: csv
                            };

                            // 4) Fire MERGE (partial update)
                            oModel.update(sPath, payload, {
                                merge: true, // forces MERGE instead of PUT
                                success: (oData) => {
                                    // If backend returns Z_MESSAGE rows, handle them (optional)
                                    const rows = Array.isArray(oData?.results) ? oData.results : (oData ? [oData] : []);
                                    const messages = rows
                                        .map(r => (r?.Z_MESSAGE || "").toString().trim())
                                        .filter(Boolean);

                                    if (messages.length) {
                                        sap.m.MessageBox.error([...new Set(messages)].join("\n"));
                                    } else {
                                        sap.m.MessageToast.show(`Requested move for ${aHuIds.length} HU(s) → ${destBin} ${destHu}`);
                                        try { this.getView().getModel()?.refresh(true); } catch (_) { }
                                    }
                                    this.getView().setBusy(false);
                                },
                                error: (error) => {
                                    let msg = "Request failed.";
                                    try {
                                        if (error?.responseText) {
                                            msg = JSON.parse(error.responseText)?.error?.message?.value || msg;
                                        } else if (error?.response?.body) {
                                            const xml = jQuery.parseXML(error.response.body);
                                            msg = xml?.querySelector?.("message")?.textContent || msg;
                                        }
                                    } catch (_) { }
                                    sap.m.MessageBox.error(msg);
                                    this.getView().setBusy(false);
                                }
                            });

                        }.bind(this)
                    }),
                    endButton: new sap.m.Button({
                        text: "Cancel",
                        press: function () {
                            this.oHuDialog.close();
                            this.oHuDialog.destroy();
                            this.oHuDialog = null;
                        }.bind(this)
                    })
                });
            }
            this.oHuDialog.open();
        }
    });
});